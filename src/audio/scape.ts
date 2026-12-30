import { clamp, damp, smooth } from '../core/math.ts';
import type { PlaceId, Volume } from '../contract.ts';
import type { Person } from '../sim/people.ts';
import type { World } from '../sim/world.ts';
import { CUES, type Cue } from './cues.ts';
import { Folk } from './folk.ts';
import type { Order } from './forge.ts';
import { hear, type Ear, type Heard, type Spot } from './hearing.ts';
import { KINDS, checkKinds, type Frame, type Kind, type SoundSource } from './kinds.ts';
import { Bank } from './bank.ts';
import { Kit, Strip, type Bus } from './kit.ts';
import { Conductor, townVenues, type Venue } from './music.ts';
import { Room } from './room.ts';
import { Schwarm } from './schwarm.ts';
import { townSources } from './sources.ts';

export type Voice = {
  strip: Strip; at: SoundSource['at']; near: number; reach: number; gain: number;
  /** Schließt sich, sobald alles verklungen ist */
  once: boolean;
  /** Der Tipp, auf den sie antwortet; `was` sagt, worauf getippt wurde */
  readonly tipp: { readonly was: string } | null;
  /** Gehört zum Zimmer, nicht zur Anlage */
  fixed: Heard | null;
};
type Live = { voice: Voice; tick: (f: Frame) => void; src: SoundSource };
type Place = Pick<SoundSource, 'at' | 'reach' | 'near' | 'gain'>;

/** Dauerquellen, die zugleich klingen dürfen */
export const MAX_VOICES = 14;
/** Dazu Schritte, Stimmen, Glocken und andere Augenblicke */
export const MAX_EXTRAS = 13;
/** So weit im Voraus wird geplant */
export const AHEAD = 0.26;
const CONTROL = 0.08;
/** So viele Sekunden zu spät darf die Antwort auf einen Tipp klingen, wenn ihre Aufnahme noch lädt */
export const GEDULD = 1;
/** Alles andere, etwa Schritte, Uhren, Glocken und jeder Klang in einer Folge: Später gehörte es nicht mehr zum Bild. Reicht gerade, um Geladenes zu entpacken. */
const GEDULD_LAUFEND = 0.1;

/** In einer Folge bestimmt sie, was zu hören ist (audio/film). Ohne Regie klingt alles, was geschieht. */
export type Regie = {
  /** Darf dieses Ereignis klingen? */
  darf: (ereignis: string) => boolean;
  /** Anteil 0…1 einer Dauerquelle */
  pegel: (id: string) => number;
  /** Wie hell sie klingt: 1 wie sonst, kleiner ist dumpfer, etwa durch eine Wand */
  hell: (id: string) => number;
  /** Wessen Schritte man hört und wie laut */
  schritte: (p: Person) => number;
};

/**
 * Die Klanglandschaft. Kennt nur einen BaseAudioContext und wird von außen getaktet;
 * darum läuft im Browser und beim Rendern ohne Echtzeit derselbe Code.
 */
export class Scape {
  readonly ctx: BaseAudioContext;
  regie: Regie | null = null;
  /** Die Welt, die gerade zu hören ist; wechselt mit `show` */
  w: World;
  readonly kit: Kit;
  readonly music: Conductor;
  /** Letzte Ausgangsstufe; der Besitzer blendet daran ein und aus. */
  readonly out: GainNode;
  readonly ear: Ear = { x: 0, y: 90, z: 160, rx: 1, ry: 0, rz: 0, fx: 0, fy: -0.5, fz: -0.8, dist: 200 };
  /** Ort, an dem der Zuschauer gerade selbst sitzt */
  platz: PlaceId | null = null;
  /** 0 mitten drin … 1 die ganze Anlage im Blick */
  far = 1;
  now = 0;
  readonly sources = new Map<string, SoundSource>();
  readonly cues = new Map<string, Cue>(Object.entries(CUES));
  private live = new Map<string, Live>();
  private extras = new Set<Voice>();
  private dying: { strip: Strip; at: number }[] = [];
  private spin: number[] = [];
  private dark: boolean[];
  private tipp: Voice['tipp'] = null;
  private control = -1;
  private last = -1;
  /** Musik und Dauerquellen machen Platz: Anteil, bis wann, und wie weit sie gerade zurück sind */
  private platzda = { anteil: 1, bis: -1, jetzt: 1 };
  private musikstärke = 1;
  readonly folk: Folk;
  private readonly schwarm: Schwarm;
  private interior: Room;
  private buses: Record<'welt' | 'himmel' | 'musik' | 'raum' | 'stube', Bus>;
  private vol: { master: GainNode; musik: GainNode[]; umgebung: GainNode[] };
  private tint: { hp: BiquadFilterNode; lp: BiquadFilterNode; g: GainNode; send: GainNode; hall: GainNode };
  private halls: { node: ConvolverNode; order: Order; key: string }[];
  private spot: Spot = { x: 0, y: 0, z: 0, muffle: 0 };
  private heard: Heard = { gain: 0, pan: 0, cut: 8000, wet: 0.2 };

  /** `offline`: Gerechnetes sofort statt im Hintergrund; auf Aufnahmen wartet, wer rendert, mit `kit.bank.settled()`. */
  constructor(ctx: BaseAudioContext, w: World, vol: Volume, offline = false) {
    this.ctx = ctx;
    this.w = w;
    this.dark = [...w.power.failed];
    this.kit = new Kit(ctx, new Bank(ctx, offline));
    const g = (gain = 1) => new GainNode(ctx, { gain }), sum = g(), hallA = new ConvolverNode(ctx, { disableNormalization: true }), hallB = new ConvolverNode(ctx, { disableNormalization: true });
    const b = { weltDry: g(), weltWet: g(), himmelDry: g(), himmelWet: g(), musDry: g(), musWet: g(), raumDry: g(), raumWet: g(), stubeWet: g() };
    this.vol = { master: g(), musik: [b.musDry, b.musWet, b.stubeWet], umgebung: [b.weltDry, b.weltWet, b.himmelDry, b.himmelWet, b.raumDry, b.raumWet] };
    this.tint = { hp: new BiquadFilterNode(ctx, { type: 'highpass', frequency: 30, Q: 0.5 }), lp: new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 16000, Q: 0.4 }), g: g(), send: g(0), hall: g(0.8) };
    // Tal
    b.weltWet.connect(hallA);
    b.musWet.connect(hallA);
    b.himmelWet.connect(hallA);
    hallA.connect(this.tint.hall).connect(this.tint.hp);
    // Anlage: aus der Ferne dünner und kleiner, dafür hört man das Zimmer um sie herum
    b.weltDry.connect(this.tint.hp);
    this.tint.hp.connect(this.tint.lp).connect(this.tint.g).connect(sum);
    this.tint.g.connect(this.tint.send).connect(hallB);
    // Über der Anlage: So groß wie ein Feuerwerk klingt nichts aus der Spielzeugwelt, darum bleiben ihm auch von weitem die Tiefen.
    b.himmelDry.connect(sum);
    // Zimmer
    b.raumDry.connect(sum);
    b.musDry.connect(sum);
    b.raumWet.connect(hallB);
    b.stubeWet.connect(hallB);
    hallB.connect(g(0.9)).connect(sum);
    this.buses = { welt: { dry: b.weltDry, wet: b.weltWet }, himmel: { dry: b.himmelDry, wet: b.himmelWet }, musik: { dry: b.musDry, wet: b.musWet }, raum: { dry: b.raumDry, wet: b.raumWet }, stube: { dry: b.musDry, wet: b.stubeWet } };
    this.halls = [
      { node: hallA, key: 'hall/tal', order: { what: 'impulse', sec: 2.4, dark: 3400, early: [[0.021, 0.5], [0.043, 0.4], [0.082, 0.3], [0.13, 0.22]], seed: 4 } },
      { node: hallB, key: 'hall/zimmer', order: { what: 'impulse', sec: 0.62, dark: 5200, early: [[0.006, 0.6], [0.011, 0.5], [0.017, 0.4], [0.026, 0.3]], seed: 9 } },
    ];
    // Begrenzer. Der Kompressor hebt von sich aus an, das nimmt `trim` zurück; die Kennlinie dahinter ist die feste Decke.
    const comp = new DynamicsCompressorNode(ctx, { threshold: -14, knee: 8, ratio: 10, attack: 0.004, release: 0.22 }), trim = g(0.49), clip = new WaveShaperNode(ctx, { curve: ceiling() });
    this.out = g(0);
    sum.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 24, Q: 0.5 })).connect(this.vol.master).connect(comp).connect(trim).connect(clip).connect(this.out).connect(ctx.destination);

    this.folk = new Folk(this);
    this.interior = new Room(this);
    this.schwarm = new Schwarm(this);
    this.music = new Conductor(this, townVenues());
    for (const s of townSources(w)) this.sources.set(s.id, s);
    this.setVolumes(vol, 0);
  }

  /** Wechselt zu einer anderen Welt. Was noch klingt, gehört zur alten und verstummt; das Zimmer klingt weiter. */
  show(w: World): void {
    if (w === this.w) return;
    this.w = w;
    this.platzda.bis = -1;
    for (const id of [...this.live.keys()]) this.end(id);
    this.folk.leave();
    for (const v of [...this.extras]) if (!v.fixed) this.close(v);
    this.dark = [...w.power.failed];
    this.spin = [...w.power.level];
  }
  setVolumes(v: Volume, tc = 0.08): void {
    const t = this.ctx.currentTime, set = (g: GainNode, x: number) => (tc ? g.gain.setTargetAtTime(loudness(x), t, tc) : g.gain.setValueAtTime(loudness(x), t));
    set(this.vol.master, clamp(v.gesamt));
    this.musikstärke = loudness(clamp(v.musik));
    for (const g of this.vol.musik) set(g, clamp(v.musik) * Math.sqrt(this.platzda.jetzt));
    for (const g of this.vol.umgebung) set(g, clamp(v.umgebung));
  }
  /** Für eine Hauptsache treten Musik und Umgebung auf `anteil` zurück und kommen nach `bis` langsam wieder. */
  zurück(anteil: number, bis: number): void {
    Object.assign(this.platzda, { anteil, bis });
  }
  get voices(): { sources: number; extras: number; hits: number } {
    return { sources: this.live.size, extras: this.extras.size, hits: this.kit.hits };
  }
  /** Kennungen der gerade klingenden Dauerquellen */
  get sounding(): string[] {
    return [...this.live.keys()];
  }

  private locate(at: SoundSource['at']): Spot {
    const s = this.spot;
    s.muffle = 0;
    if (typeof at === 'function') at(this.w, s);
    else [s.x, s.y, s.z] = at;
    return s;
  }
  private measure(p: Place): Heard {
    const w = this.w.weather;
    return hear(this.ear, this.locate(p.at), p.near ?? p.reach / 5, p.reach, clamp(0.35 * w.cover + 0.5 * w.snowfall + 0.3 * w.mist), this.heard);
  }
  loud(p: Place): number {
    return this.measure(p).gain * (p.gain ?? 1);
  }
  /** Abstand eines Ortes zum Blickziel */
  offGaze(p: Place): number {
    const e = this.ear, s = this.locate(p.at), r = e.dist / 2;
    return Math.hypot(s.x - e.x - e.fx * r, s.y - e.y - e.fy * r, s.z - e.z - e.fz * r);
  }
  /** Mischpultzug an einem Ort der Anlage. `instant`: der erste Laut zählt, also ohne Einblendung. */
  open(p: Place, bus: 'welt' | 'himmel' | 'musik' = 'welt', instant = false): Voice | null {
    let n = 0;
    for (const v of this.extras) if (!v.fixed) n++;
    if (n >= MAX_EXTRAS) return null;
    const h = this.measure(p);
    if (h.gain <= 0 && instant) return null;
    const v: Voice = { strip: new Strip(this.kit, this.buses[bus]), at: p.at, near: p.near ?? p.reach / 5, reach: p.reach, gain: p.gain ?? 1, once: false, tipp: this.tipp, fixed: null };
    v.strip.place(this.now, h, v.gain, instant ? 0 : 0.1);
    this.extras.add(v);
    return v;
  }
  /** Mischpultzug im Bastelzimmer, unabhängig von der Kamera */
  roomVoice(gain: number, pan: number, cut: number, wet: number, bus: 'raum' | 'stube'): Voice {
    const v: Voice = { strip: new Strip(this.kit, this.buses[bus]), at: [0, 0, 0], near: 1, reach: 1, gain, once: false, tipp: this.tipp, fixed: { gain: 1, pan, cut, wet } };
    v.strip.place(this.now, v.fixed!, gain, 0);
    this.extras.add(v);
    return v;
  }
  close(v: Voice, tc = 0.12, later = 0): void {
    // Ein Weltwechsel schließt auch, was andere noch in der Hand haben.
    if (this.extras.delete(v)) this.fadeOut(v.strip, tc, later);
  }
  /** Blendet aus und hält danach an, was in dem Mischpultzug noch läuft. */
  private fadeOut(strip: Strip, tc: number, later = 0): void {
    strip.fade(this.now + later, tc);
    this.dying.push({ strip, at: this.now + later + tc * 7 + 0.15 });
  }

  add(list: readonly SoundSource[]): () => void {
    checkKinds(list);
    for (const s of list) {
      this.remove(s.id);
      this.sources.set(s.id, s);
    }
    return () => this.drop(list);
  }
  drop(list: readonly SoundSource[]): void {
    for (const s of list) if (this.sources.get(s.id) === s) this.remove(s.id);
  }
  private remove(id: string): void {
    this.sources.delete(id);
    this.end(id);
  }
  private end(id: string): void {
    const l = this.live.get(id);
    if (!l) return;
    this.live.delete(id);
    this.fadeOut(l.voice.strip, 0.18);
  }
  static kind(name: string, k: Kind): void {
    KINDS[name] = k;
  }
  venue(v: Venue): void {
    this.music.venues.push(v);
  }

  event(kind: string, arg: number): void {
    if (this.regie?.darf(kind) ?? true) this.cues.get(kind)?.(this, arg);
  }

  /** Was `tu` anschlägt, antwortet auf einen Tipp auf `was`: Es darf auf seine Aufnahmen warten, und sie laden zuerst. */
  tippe(was: string, tu: () => void): void {
    this.tipp = { was };
    try {
      tu();
    } finally {
      this.tipp = null;
    }
  }

  /** Hinter dicken Mauern bleibt von draußen nur ein fernes Rauschen. */
  private get mauern(): boolean {
    return this.platz === 'ort:kirche';
  }

  private machPlatz(now: number, step: number): void {
    const p = this.platzda, soll = now < p.bis ? p.anteil : 1;
    if (Math.abs(p.jetzt - soll) < 0.002) return;
    p.jetzt = damp(p.jetzt, soll, soll < p.jetzt ? 1.2 : 0.45, step);
    if (Math.abs(p.jetzt - soll) < 0.002) p.jetzt = soll;
    for (const g of this.vol.musik) g.gain.setTargetAtTime(this.musikstärke * p.jetzt, now, 0.1);
  }
  /** Stimmen vergeben: laut und nah gewinnt, wer schon klingt, bleibt etwas eher. */
  private cast(): void {
    const w = this.w, list: { s: SoundSource; score: number; level: number }[] = [];
    for (const s of this.sources.values()) {
      const on = this.live.has(s.id);
      let level = s.level ? s.level(w) : 1;
      level *= this.platzda.jetzt;
      level *= this.regie?.pegel(s.id) ?? (this.mauern ? 0.25 : 1);
      if (s.quarter !== undefined) level *= this.spin[s.quarter] ?? 1;
      if (level <= 0.001) {
        if (on) this.end(s.id);
        continue;
      }
      const score = this.loud(s) * level * (on ? 1.35 : 1);
      if (score < (on ? 0.003 : 0.005)) {
        if (on) this.end(s.id);
        continue;
      }
      list.push({ s, score, level });
    }
    list.sort((a, b) => b.score - a.score);
    list.forEach(({ s, level }, i) => {
      let l = this.live.get(s.id);
      if (i >= MAX_VOICES) {
        if (l) this.end(s.id);
        return;
      }
      const h = this.measure(s);
      h.cut *= this.regie?.hell(s.id) ?? (this.mauern ? 0.15 : 1);
      if (!l) {
        const strip = new Strip(this.kit, this.buses.welt);
        l = { voice: { strip, at: s.at, near: 0, reach: 0, gain: 1, once: false, tipp: null, fixed: null }, tick: KINDS[s.kind]!(strip, s), src: s };
        this.live.set(s.id, l);
      }
      l.voice.gain = level;
      l.voice.strip.place(this.now, h, (s.gain ?? 1) * level);
    });
  }

  /** Einmal je Bild. */
  update(ear: Ear): void {
    const now = (this.now = this.ctx.currentTime), dt = this.last < 0 ? 0 : clamp(now - this.last, 0, 0.25), w = this.w;
    if (this.last >= 0 && now <= this.last) return;
    this.last = now;
    Object.assign(this.ear, ear);
    this.far = smooth(48, 185, ear.dist);
    this.kit.deliver(now);
    this.nachholen(now);
    this.kit.bank.lade();
    for (const h of this.halls)
      if (!h.node.buffer) {
        const b = this.kit.bank.get(h.key, h.order);
        if (b) h.node.buffer = b;
      }
    if (now - this.control >= CONTROL) {
      const step = this.control < 0 ? 0 : now - this.control;
      this.control = now;
      this.kit.tidy(now);
      w.power.level.forEach((l, i) => (this.spin[i] = damp(this.spin[i] ?? l, l, l < (this.spin[i] ?? l) ? 1 : 1.7, step)));
      w.power.failed.forEach((f, q) => {
        if (f && !this.dark[q]) this.event('dunkel', q);
        this.dark[q] = f;
      });
      this.machPlatz(now, step);
      this.cast();
      for (const v of this.extras) {
        if (v.once && !v.strip.wartet && now > v.strip.tail + 0.05) this.close(v, 0.02);
        else v.strip.place(now, v.fixed ?? this.measure(v), v.gain);
      }
      this.dying = this.dying.filter((d) => {
        if (now < d.at) return true;
        d.strip.drop();
        return false;
      });
      const t = this.tint, set = (p: AudioParam, v: number) => p.setTargetAtTime(v, now, 0.25);
      set(t.hp.frequency, 30 + 190 * this.far);
      set(t.lp.frequency, 16000 - 7500 * this.far);
      set(t.g.gain, 0.72 - 0.34 * this.far);
      set(t.send.gain, 0.5 * this.far);
      set(t.hall.gain, 0.8 * (1 - 0.35 * clamp(w.weather.cover * 0.5 + w.weather.snowfall)));
    }
    const f: Frame = { w, now, until: now + AHEAD, dt, drive: 0, level: 1 };
    for (const l of this.live.values()) {
      f.drive = l.src.drive?.(w) ?? 0;
      f.level = l.voice.gain;
      l.tick(f);
    }
    this.folk.tick(w, now);
    this.schwarm.tick(w, now);
    this.interior.tick(f);
    this.music.tick(w, now, now + AHEAD, dt);
  }
  /** Holt Schläge nach, deren Aufnahme eben erst kam. In einer Folge muss der Zeitpunkt stimmen, darum gibt es dort keine lange Geduld. */
  private nachholen(now: number): void {
    const jüngster = new Map<string, Voice['tipp']>();
    for (const l of this.live.values()) l.voice.strip.nachholen(now, GEDULD_LAUFEND, false);
    // Die jüngsten zuerst: Wer beim Warten noch einmal auf dasselbe tippt, hört ein Horn und nicht drei zugleich, auch wenn der Zug inzwischen weiter ist.
    for (const v of [...this.extras].reverse()) {
      if (!v.strip.wartet) continue;
      const tipp = this.regie ? null : v.tipp;
      // Im Zimmer hat kein Klang einen Ort: Drei Sterne sind drei Töne.
      if (tipp && !v.fixed && !v.strip.tail) {
        if (!jüngster.has(tipp.was)) jüngster.set(tipp.was, tipp);
        else if (jüngster.get(tipp.was) !== tipp) {
          this.close(v);
          continue;
        }
      }
      v.strip.nachholen(now, tipp ? GEDULD : GEDULD_LAUFEND, tipp !== null);
    }
  }
  /** Mittlere Netzspannung der ganzen Anlage */
  get mains(): number {
    return this.spin.length ? this.spin.reduce((a, b) => a + b, 0) / this.spin.length : 1;
  }
  dispose(): void {
    this.kit.bank.close();
  }
}

/** Reglerstellung 0…1 → Verstärkung. 0,8 ist die gemischte Lautstärke, darüber bleiben knapp 4 dB Luft. */
const loudness = (v: number): number => (v / 0.8) ** 2;
/** Bis −4,5 dB unverändert, darüber weich gegen −1 dB. */
function ceiling(): Float32Array<ArrayBuffer> {
  const N = 4097, c = new Float32Array(N), a = 0.6, top = 0.89;
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * 2 - 1, m = Math.abs(x);
    c[i] = Math.sign(x) * (m < a ? m : a + (top - a) * Math.tanh((m - a) / (top - a)));
  }
  return c;
}
