import type { Person } from '../../sim/people.ts';
import type { World } from '../../sim/world.ts';
import type { Laut } from '../dsp.ts';
import type { Order } from '../forge.ts';
import { AHEAD, type Regie, type Scape } from '../scape.ts';
import { parseNotes } from '../scores.ts';
import type { TakeName } from '../takes.ts';
import { Untergrund } from './grund.ts';
import { Nachtlied, Platte, Schnurren } from './platte.ts';
import { finde, type Szene } from './szenen.ts';
import { Spieler } from './stueck.ts';
import { Uhren } from './uhren.ts';
import { FASSUNGEN, SCHRITT, TEILE, Weise } from './weise.ts';

/** Nur diese Ereignisse der Welt klingen auch im Film. Alle anderen platzten in seine Pausen. */
const ERLAUBT: ReadonlySet<string> = new Set(['wink']);
/** Tiefer als am Bahnhof, dadurch rund und freundlich. So trifft das Horn (aufgenommen: 835 Hz) das c'', mit dem Herrn Eiligs Melodie gleich danach beginnt. */
const HORN = 523.25 / 835;
const BAHNSTEIG = { x: -12, z: 47 } as const;
type Ort = readonly [x: number, y: number, z: number];
/** Schlag: Aufnahme, Verzögerung, Stärke, Tempo, Tiefpass in Hz */
export type Schlag = readonly [take: TakeName, nach: number, laut: number, tempo?: number, tief?: number];

/**
 * Regie für den Ton einer Folge: dieselbe Klanglandschaft wie sonst, nur schweigt, was nicht zur Einstellung gehört.
 * Dazu kommen Herrn Eiligs Weise und seine Uhren, die Platte des Karussells und was ganz nah vor der Kamera geschieht.
 */
export class FilmTon implements Regie {
  readonly scape: Scape;
  readonly weise: Weise;
  /** Die Melodie jeder anderen Folge */
  readonly musik: Spieler;
  private readonly grund: Untergrund;
  readonly uhren: Uhren;
  readonly karussell: Platte;
  readonly chor: Platte;
  readonly lied: Nachtlied;
  private readonly schnurren: Schnurren;
  /** Dunkel, und die Welt eilt voraus */
  private blende = false;
  private szene: Szene = {};
  /** Zug, um den es geht: der zuletzt am Bahnsteig stand, als ein Bild aufging */
  private zug = -1;
  private readonly gewesen = new Set<string>();
  /** Dasselbe, aber über die Schnitte eines Kapitels hinweg */
  private readonly imLauf = new Set<string>();
  private readonly beginne = new Map<string, number>();
  private readonly oft = new Map<string, number>();
  private readonly wege = new Map<string, { x: number; z: number; weg: number; ruht: boolean }>();
  private kapitel = '';
  private welt: World | null = null;
  private seit = 0;
  private zähler = 0;

  constructor(scape: Scape) {
    this.scape = scape;
    this.weise = new Weise(scape);
    this.musik = new Spieler(scape);
    this.grund = new Untergrund(scape);
    this.uhren = new Uhren(scape);
    this.karussell = new Platte(scape, 'platte_volkslied', true);
    this.chor = new Platte(scape, 'chor_ros', false);
    this.lied = new Nachtlied(scape);
    this.schnurren = new Schnurren(scape);
  }
  darf(ereignis: string): boolean {
    return !this.blende && (ERLAUBT.has(ereignis) || (ereignis === 'schwarm' && !!this.szene.vögel));
  }
  private istZug(id: string): boolean {
    return id.startsWith(`zug${this.zug}/`);
  }
  pegel(id: string): number {
    const { zug, welt } = this.szene;
    if (this.blende) return 0;
    if (zug && this.istZug(id)) return zug(this.rollt, this);
    return welt?.(id) ?? 0;
  }
  hell(): number {
    return this.szene.drinnen ? 0.12 : 1;
  }
  schritte(p: Person): number {
    return !this.blende && p === this.scape.w.people.eilig ? 3.4 : 0;
  }

  /** `mittendrin`: Jemand schaltet den Ton erst jetzt ein. Was beim Aufgehen des Bilds klang, ist dann vorbei. */
  einstellung(id: string, mittendrin = false): void {
    const { kapitel, nummer, szene: s, vorrat, laute } = finde(id), { weise, uhren, scape } = this;
    this.szene = s;
    this.blende = false;
    this.gewesen.clear();
    this.zähler = 0;
    this.seit = scape.w.time;
    if (kapitel !== this.kapitel || scape.w !== this.welt) {
      this.imLauf.clear();
      this.beginne.clear();
      this.wege.clear();
      this.oft.clear();
    }
    this.kapitel = kapitel;
    this.welt = scape.w;
    const da = scape.w.rail.trains.findIndex((t) => t.stop === 'bahnhof');
    if (da >= 0) this.zug = da;
    else if (s.einfahrt || this.zug < 0) this.zug = this.nächster();
    for (const n of vorrat) scape.kit.bank.take(n);
    // Gerechnet ist ein Laut erst nach einem Augenblick. Der Nieser darf nicht zu spät kommen.
    for (const art of laute) scape.kit.bank.get(art, { what: 'laut', art });
    uhren.stelle(s.uhren ?? null);
    this.karussell.stelle(s.karussell ?? null);
    this.chor.stelle(s.chor ?? null);
    this.schnurren.stelle(s.schnurren ?? 0);
    this.grund.stelle(s.grund ?? []);
    if (!s.weise) weise.aus(s.schnitt ? 0.02 : 0.25);
    else if (s.weise !== 'ausklang') {
      weise.spiele(s.weise.fassung, mittendrin ? 0 : s.weise.warte);
      weise.lautstärke = s.weise.laut ?? 1;
    }
    if (s.musik) this.musik.spiele(mittendrin ? { ...s.musik, warte: 0 } : s.musik);
    else this.musik.aus();
    if (!mittendrin) s.beginn?.(this);
    this.imLauf.add(nummer);
  }
  verdunkle(an: boolean): void {
    this.blende = an;
    if (an) this.schweige();
  }
  /** Die Folge ist vorbei. Nur das Schlaflied singt seine Strophe unter dem Schlussbild zu Ende. */
  ende(): void {
    this.szene = {};
    this.schweige();
  }
  /** Eine andere Welt wird gezeigt. */
  verlasse(): void {
    this.ende();
    this.lied.aus(0.4);
  }
  private schweige(): void {
    this.weise.aus(0.4);
    this.musik.aus(0.4);
    this.uhren.stelle(null);
    this.karussell.stelle(null);
    this.chor.stelle(null);
    this.schnurren.stelle(0);
    this.grund.stelle([]);
  }
  /** Einmal je Bild, nach der Klanglandschaft */
  tick(): void {
    const { now, w } = this.scape;
    this.lied.tick(now, now + AHEAD);
    if (this.blende) return;
    this.szene.weiter?.(this, w);
    this.uhren.tick(now, now + AHEAD);
    this.weise.tick(now, now + AHEAD);
    this.musik.tick();
    this.karussell.tick(w, now);
    // Zwei Musiken zugleich wären Lärm: Der Chor wartet, bis die Platte fast steht.
    if (this.karussell.schwung < 0.35) this.chor.tick(w, now);
    this.schnurren.tick(w, now);
    this.grund.tick(now);
  }

  /* ------------------------------------------------ Bausteine der Szenen */

  /** Der Zug, der dem Bahnsteig gerade am nächsten ist */
  private nächster(): number {
    const { sources, w } = this.scape, weit = w.rail.trains.map((_, i) => {
      const at = sources.get(`zug${i}/lok`)?.at, o = { x: Infinity, y: 0, z: 0, muffle: 0 };
      if (typeof at === 'function') at(w, o);
      return Math.hypot(o.x - BAHNSTEIG.x, o.z - BAHNSTEIG.z);
    });
    return weit.indexOf(Math.min(...weit));
  }
  /** Fährt der Zug, um den es geht? */
  get rollt(): boolean {
    return (this.scape.w.rail.trains[this.zug]?.v ?? 0) > 0.05;
  }
  /** War das in dieser Einstellung schon? */
  war(was: string): boolean {
    return this.gewesen.has(was);
  }
  einmal(was: string, tu?: () => void): void {
    if (this.gewesen.has(was)) return;
    this.gewesen.add(was);
    tu?.();
  }
  /** Das wievielte Mal in diesem Kapitel, ab 0 */
  zähle(was: string): number {
    const n = this.oft.get(was) ?? 0;
    this.oft.set(was, n + 1);
    return n;
  }
  /** War das in diesem Kapitel schon? Auch die Nummer einer gezeigten Einstellung zählt. */
  warImKapitel(was: string): boolean {
    return this.imLauf.has(was);
  }
  einmalImKapitel(was: string, tu: () => void): void {
    if (this.imLauf.has(was)) return;
    this.imLauf.add(was);
    tu();
  }
  /** Ruft `tu` für jede Stufe auf, die seit dem letzten Mal erreicht wurde. Was vor dem Bild geschah, bleibt stumm; ohne `ab` klingt die laufende Stufe noch. */
  stufen(bis: number, tu: (n: number) => void, ab = Math.max(0, bis - 1)): void {
    this.einmal('stufen', () => (this.zähler = ab));
    while (this.zähler < bis) tu(++this.zähler);
  }
  /** Ruft `tu` alle `schritt` Einheiten Weg auf, die jemand vor der Kamera zurücklegt, und `losgeht`, wenn er aus dem Stand kommt. Ein Sprung an einen anderen Ort zählt nicht. */
  gang(wer: string, { x, z }: { readonly x: number; readonly z: number }, schritt: number, tu: (n: number) => void, losgeht?: () => void): void {
    const g = this.wege.get(wer);
    if (!g) return void this.wege.set(wer, { x, z, weg: 0, ruht: true });
    const d = Math.hypot(x - g.x, z - g.z), n = Math.floor(g.weg / schritt);
    if (losgeht && g.ruht && d > 0.004 && d < 1.5) losgeht();
    Object.assign(g, { x, z, ruht: d <= 0.004, weg: g.weg + (d < 1.5 ? d : 0) });
    if (Math.floor(g.weg / schritt) > n) tu(n);
  }
  /** Sekunden der Filmwelt, seit das Bild aufging */
  get dauert(): number {
    return this.scape.w.time - this.seit;
  }
  /** Sekunden der Filmwelt, seit das zum ersten Mal in diesem Kapitel galt; -1: noch nie */
  seitDem(was: string, gilt: boolean): number {
    const { time } = this.scape.w;
    if (gilt && !this.beginne.has(was)) this.beginne.set(was, time);
    return time - (this.beginne.get(was) ?? time + 1);
  }
  /** Tuuut! Von dort, wo der Zug steht. `dumpf`: von drinnen gehört */
  pfiff(dumpf = false): void {
    const s = this.scape, at = s.sources.get(`zug${this.zug}/lok`)?.at, v = at && s.open({ at, near: 24, reach: 190, gain: 1 }, 'welt', true);
    if (!v) return;
    v.strip.hit('horn', s.now + 0.05, 0.42, HORN, dumpf ? { type: 'lowpass', frequency: 900 } : undefined, 1.25);
    v.once = true;
  }
  /** Der kleine Zug im Schaufenster: dasselbe Horn, zwei Oktaven höher und winzig */
  tuut(): void {
    const v = this.scape.roomVoice(1, 0, 4200, 0.4, 'raum');
    v.strip.hit('horn', this.scape.now + 0.04, 0.17, HORN * 4, undefined, 0.5);
    v.once = true;
  }
  /** Ein paar Töne nacheinander, etwa eine gepfiffene Frage. Der letzte bleibt stehen. */
  töne(take: TakeName, midi: readonly number[], abstand: number, stärke: number, nach = 0): void {
    const v = this.scape.roomVoice(1, 0, 9000, 0.45, 'stube');
    midi.forEach((m, i) => v.strip.tone(take, m, this.scape.now + 0.03 + nach + i * abstand, stärke, abstand * (i === midi.length - 1 ? 1.9 : 0.85), 0.03, 0.15));
    v.once = true;
  }
  /**
   * Ruft `tu` einmal, `nach` Sekunden nachdem die Regie ein Ding diese Haltung einnehmen ließ. Wer später dazukommt, hört es nicht mehr.
   */
  sobald(ding: string, haltung: string, nach: number, tu: () => void): void {
    const l = this.scape.w.regie.lage(ding), t = l ? this.scape.w.time - l.seit : -1;
    if (l?.haltung === haltung && t >= nach && t < nach + 0.6) this.einmalImKapitel(`${ding}/${haltung}/${l.seit}/${nach}`, tu);
  }
  /** Einzelner heller Ton, etwa für eine Bewegung, die man mitzählen kann */
  ton(midi: number, stärke = 1): void {
    const v = this.scape.roomVoice(1, 0, 9000, 0.4, 'stube');
    v.strip.tone(midi < 72 ? 'harfe' : 'klangstab', midi, this.scape.now + 0.02, (midi < 72 ? 0.21 : 0.14) * stärke);
    v.once = true;
  }
  /** Ganz nah vor der Kamera, wo immer sie steht */
  nah(...schläge: readonly Schlag[]): void {
    const s = this.scape, v = s.roomVoice(1, 0, 9000, 0.3, 'raum');
    for (const [take, nach, laut, tempo, tief] of schläge) v.strip.hit(take, s.now + 0.03 + nach, laut, tempo, tief ? { type: 'lowpass', frequency: tief } : undefined);
    v.once = true;
  }
  laut(art: Laut, stärke: number, o: { readonly nach?: number; readonly tempo?: number; readonly ort?: Ort } = {}): void {
    this.gerechnet(art, { what: 'laut', art }, stärke, o);
  }
  /** Von Herrn Eilig selbst */
  seinLaut(art: Laut, stärke: number): void {
    const { x, y, z } = this.scape.w.people.eilig;
    this.laut(art, stärke, { ort: [x, y + 1, z] });
  }
  /** Jemand summt den Anfang der Weise vor sich hin. */
  summe(stärke: number): void {
    const viertel = 60 / (FASSUNGEN.gemütlich.tempo * SCHRITT), töne = parseNotes(TEILE.frage.melody).notes.map((n) => [n.at * viertel, n.dur * viertel, 440 * 2 ** ((n.midi - 69) / 12)] as const);
    this.gerechnet('summen', { what: 'summen', töne }, stärke, { nach: 0.5 });
  }
  private gerechnet(key: string, order: Order, stärke: number, { nach = 0, tempo = 1, ort }: { readonly nach?: number; readonly tempo?: number; readonly ort?: Ort }): void {
    const s = this.scape, due = s.now + nach, { szene } = this;
    s.kit.fetch(key, order, due + 1.5, (b) => {
      // Kam das Bild inzwischen weiter, ist der Augenblick vorbei.
      if (!b || szene !== this.szene || this.blende) return;
      const v = ort ? s.open({ at: ort, near: 10, reach: 40, gain: 1 }, 'welt', true) : s.roomVoice(1, 0, 9000, 0.3, 'raum');
      if (!v) return;
      v.strip.play(b, Math.max(due, s.now) + 0.02, stärke, tempo);
      v.once = true;
    });
  }
}
