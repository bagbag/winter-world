import { makeRng } from '../core/math.ts';
import type { Bank } from './bank.ts';
import type { Order } from './forge.ts';
import type { Heard } from './hearing.ts';
import { TAKES, type Take, type TakeName } from './takes.ts';

/** Höchstzahl gleichzeitiger Einzelschläge in der ganzen Welt */
export const MAX_HITS = 64;
/** Ein Schlag, dessen Aufnahme noch unterwegs ist */
type Wartend = { readonly name: TakeName; readonly t: number; readonly los: (parts: readonly AudioBuffer[], t: number) => void };
/** Der Hallweg und der trockene Weg eines Mischpultzuges */
export type Bus = { dry: AudioNode; wet: AudioNode };

export class Kit {
  readonly ctx: BaseAudioContext;
  readonly bank: Bank;
  readonly rng = makeRng(1207);
  /** Endzeiten laufender Einzelschläge */
  private ends: number[] = [];
  private waiting: { key: string; order: Order; until: number; use: (b: AudioBuffer | null) => void }[] = [];
  constructor(ctx: BaseAudioContext, bank: Bank) {
    this.ctx = ctx;
    this.bank = bank;
  }
  get hits(): number {
    return this.ends.length;
  }
  /**
   * Übergibt den Klang, sobald er gerechnet ist, oder null, wenn er bis `until` nicht fertig wurde.
   * Für Einmaliges wie einen gesprochenen Satz, der sonst beim ersten Mal ausfiele.
   */
  fetch(key: string, order: Order, until: number, use: (b: AudioBuffer | null) => void): void {
    const b = this.bank.get(key, order);
    if (b) use(b);
    else this.waiting.push({ key, order, until, use });
  }
  deliver(now: number): void {
    if (!this.waiting.length) return;
    const list = this.waiting;
    this.waiting = [];
    for (const o of list) {
      const b = this.bank.get(o.key, o.order);
      if (b || now > o.until) o.use(b);
      else this.waiting.push(o);
    }
  }
  tidy(now: number): void {
    if (this.ends.length) this.ends = this.ends.filter((t) => t > now);
  }
  /** Platz für einen Schlag? Leise Klänge weichen zuerst. */
  admit(loud: number, end: number): boolean {
    if (loud < 0.0005 || this.ends.length >= MAX_HITS * (loud < 0.02 ? 0.7 : 1)) return false;
    this.ends.push(end);
    return true;
  }
}

/** Dauerklang mit stufenloser Lautstärke und Tonhöhe. Beginnt, sobald sein Vorrat fertig ist. */
export class Loop {
  private strip: Strip;
  private name: TakeName;
  private part: number;
  private out: AudioNode;
  private g: GainNode;
  private src: AudioBufferSourceNode | null = null;
  readonly filter: BiquadFilterNode | null;
  constructor(strip: Strip, name: TakeName, filter?: BiquadFilterOptions, part = 0) {
    const c = strip.kit.ctx;
    this.strip = strip;
    this.name = name;
    this.part = part;
    this.g = new GainNode(c, { gain: 0 });
    this.filter = filter ? new BiquadFilterNode(c, filter) : null;
    this.out = this.filter ?? this.g;
    this.filter?.connect(this.g);
    this.g.connect(strip.input);
  }
  set(now: number, gain: number, rate = 1, tc = 0.12): void {
    if (!this.src && gain > 0.0005) {
      const b = this.strip.kit.bank.take(this.name)?.[this.part];
      if (!b) return;
      this.src = new AudioBufferSourceNode(this.strip.kit.ctx, { buffer: b, loop: true, playbackRate: rate });
      this.src.connect(this.out);
      this.src.start(now, this.strip.kit.rng() * b.duration);
      this.strip.sources.push(this.src);
    }
    this.g.gain.setTargetAtTime(gain, now, tc);
    this.src?.playbackRate.setTargetAtTime(rate, now, tc);
  }
  tune(now: number, f: number, tc = 0.2): void {
    this.filter?.frequency.setTargetAtTime(f, now, tc);
  }
}

/** Ein ganzes Stück von der Platte. Der Motor bestimmt Tempo und Tonhöhe; steht er, schweigt sie. */
export class Reel {
  /** Gespielte Sekunden der Aufnahme */
  at = 0;
  readonly length: number;
  private g: GainNode;
  private src: AudioBufferSourceNode;
  constructor(strip: Strip, b: AudioBuffer, t: number, speed: number) {
    const c = strip.kit.ctx;
    this.length = b.duration;
    this.g = new GainNode(c, { gain: speed > 0.03 ? 1 : 0 });
    this.src = new AudioBufferSourceNode(c, { buffer: b, playbackRate: speed });
    this.src.connect(this.g).connect(strip.input);
    this.src.start(t);
    strip.sources.push(this.src);
  }
  turn(now: number, dt: number, speed: number): void {
    this.at += dt * speed;
    this.src.playbackRate.setTargetAtTime(speed, now, 0.05);
    this.g.gain.setTargetAtTime(Math.min(1, speed * 2.5), now, 0.05);
  }
}

/** Ein Zug am Mischpult: Einblendung, Entfernung, Richtung, Hall. Alles, was an einem Ort klingt, läuft hindurch. */
export class Strip {
  readonly kit: Kit;
  readonly input: GainNode;
  readonly sources: AudioScheduledSourceNode[] = [];
  /** Letzter gesetzter Pegel; entscheidet, ob ein Schlag überhaupt lohnt */
  gain = 0;
  /** Frühestens dann ist alles Angefangene verklungen */
  tail = 0;
  private lp: BiquadFilterNode;
  private pan: StereoPannerNode;
  private send: GainNode;
  private fresh = true;
  /** Schläge auf Aufnahmen, die noch fehlen, nach der Zeit geordnet */
  private wartend: Wartend[] = [];
  /** Um so viel ist diese Gruppe von Schlägen verschoben */
  private verzug = 0;

  constructor(kit: Kit, bus: Bus) {
    const c = kit.ctx;
    this.kit = kit;
    this.input = new GainNode(c, { gain: 0 });
    this.lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: 8000, Q: 0.3 });
    this.pan = new StereoPannerNode(c);
    this.send = new GainNode(c, { gain: 0 });
    this.input.connect(this.lp).connect(this.pan).connect(bus.dry);
    this.lp.connect(this.send).connect(bus.wet);
  }
  /** Schnitte im Film versetzen das Ohr schlagartig, darum folgt alles mit leichter Trägheit. */
  place(now: number, h: Heard, level: number, tc = 0.16): void {
    const g = h.gain * level;
    if (this.fresh) {
      this.lp.frequency.setValueAtTime(h.cut, now);
      this.pan.pan.setValueAtTime(h.pan, now);
      this.send.gain.setValueAtTime(h.wet, now);
      this.fresh = false;
      // Kurze Klänge wie eine Glocke dürfen beim ersten Schlag nicht verschluckt werden.
      if (tc === 0) this.input.gain.setValueAtTime(g, now);
    }
    this.gain = g;
    if (tc > 0) this.input.gain.setTargetAtTime(g, now, tc);
    else this.input.gain.setTargetAtTime(g, now, 0.16);
    if (h.gain > 0) {
      this.lp.frequency.setTargetAtTime(h.cut, now, 0.2);
      this.pan.pan.setTargetAtTime(h.pan, now, 0.2);
      this.send.gain.setTargetAtTime(h.wet, now, 0.2);
    }
  }
  /** Spielt einen Vorrat ab. Mit `dur` endet er früher, weich ausgeblendet. */
  play(b: AudioBuffer, t: number, gain: number, rate = 1, filter?: BiquadFilterOptions, dur = Infinity): boolean {
    const whole = b.duration / rate, cut = dur < whole * 0.9, end = t + (cut ? dur : whole);
    if (!this.kit.admit(gain * Math.max(this.gain, 0.02), end)) return false;
    const c = this.kit.ctx, s = new AudioBufferSourceNode(c, { buffer: b, playbackRate: rate }), g = new GainNode(c, { gain });
    const f = filter ? new BiquadFilterNode(c, filter) : null;
    (f ? s.connect(f) : s).connect(g).connect(this.input);
    s.onended = () => {
      g.disconnect();
      f?.disconnect();
    };
    s.start(t);
    if (cut) {
      g.gain.setTargetAtTime(0, t + dur * 0.55, dur * 0.09);
      s.stop(end);
    }
    this.tail = Math.max(this.tail, end);
    return true;
  }
  /** Gleich, wenn die Aufnahme da ist und niemand vor ihm wartet. Alles Weitere entscheidet `nachholen`. */
  sobald(name: TakeName, t: number, los: Wartend['los']): void {
    const b = this.kit.bank.take(name);
    if (b && !this.wartend.length) return los(b, t);
    const i = this.wartend.findLastIndex((q) => q.t <= t);
    this.wartend.splice(i + 1, 0, { name, t, los });
  }
  /** Der erste Schlag, der noch wartet */
  get wartet(): { readonly name: TakeName; readonly t: number } | undefined {
    return this.wartend[0];
  }
  /**
   * Spielt nach, was inzwischen da ist. Mehr als `geduld` Sekunden zu spät bleibt ein Schlag aus.
   * `gruppe`: die Antwort auf einen Tipp. Ihre Aufnahmen laden vor allen anderen, und wer hinter einem Fehlenden kommt, wartet mit: So bleiben die Abstände. Sonst steht jeder Schlag für sich.
   */
  nachholen(now: number, geduld: number, gruppe: boolean): void {
    if (!this.wartend.length) return;
    // Alle bestellen, nicht nur den vordersten
    const { bank } = this.kit, da = new Map(this.wartend.map(({ name }) => [name, bank.take(name, gruppe)]));
    if (!gruppe) {
      this.wartend = this.wartend.filter((q) => {
        const b = da.get(q.name), t = Math.max(q.t, now), wartet = t - q.t <= geduld;
        if (b && wartet) q.los(b, t);
        return !b && wartet && bank.unterwegs(q.name);
      });
      return;
    }
    for (let q = this.wartend[0]; q; q = this.wartend[0]) {
      const b = da.get(q.name), t = Math.max(q.t + this.verzug, now);
      if (t - q.t <= geduld && !b && bank.unterwegs(q.name)) return;
      this.wartend.shift();
      if (!b || t - q.t > geduld) continue;
      this.verzug = t - q.t;
      q.los(b, t);
    }
    this.verzug = 0;
  }
  /** Einzelner Schlag, jedes Mal in einer anderen Fassung */
  hit(name: TakeName, t: number, gain: number, rate = 1, filter?: BiquadFilterOptions, dur?: number): void {
    this.sobald(name, t, (b, um) => void this.play(this.kit.rng.pick(b), um, gain, rate, filter, dur));
  }
  /** Ton eines aufgenommenen Instruments: der nächste gespielte Ton, auf die gewünschte Höhe gezogen. Ohne `dur` klingt er von selbst aus. */
  tone(name: TakeName, midi: number, t: number, gain: number, dur = Infinity, attack = 0.004, release = 0.25): void {
    this.sobald(name, t, (parts, um) => this.klinge(name, parts, midi, um, gain, dur, attack, release));
  }
  private klinge(name: TakeName, parts: readonly AudioBuffer[], midi: number, t: number, gain: number, dur: number, attack: number, release: number): void {
    const tones = (TAKES[name] as Take).tones;
    if (!tones) return;
    let v = 0;
    tones.forEach((p, i) => Math.abs(p - midi) < Math.abs(tones[v]! - midi) && (v = i));
    const b = parts[v]!, rate = 2 ** ((midi - tones[v]!) / 12), hold = Math.min(dur, b.duration / rate - release), end = t + hold + release;
    if (!this.kit.admit(gain * Math.max(this.gain, 0.02), end)) return;
    const c = this.kit.ctx, s = new AudioBufferSourceNode(c, { buffer: b, playbackRate: rate }), g = new GainNode(c, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(attack, hold * 0.5));
    g.gain.setValueAtTime(gain, t + hold);
    g.gain.setTargetAtTime(0, t + hold, release / 5);
    s.connect(g).connect(this.input);
    s.onended = () => g.disconnect();
    s.start(t);
    s.stop(end);
    this.tail = Math.max(this.tail, end);
  }
  /** Ausblenden; `drop` erst danach aufrufen. */
  fade(now: number, tc = 0.12): void {
    this.gain = 0;
    this.input.gain.cancelScheduledValues(now);
    this.input.gain.setTargetAtTime(0, now, tc);
  }
  drop(): void {
    for (const s of this.sources) s.stop();
    this.sources.length = 0;
    this.input.disconnect();
    this.lp.disconnect();
    this.pan.disconnect();
    this.send.disconnect();
  }
}
