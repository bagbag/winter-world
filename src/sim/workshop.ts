import { TAU, angleDamp, approach, clamp, lerp, makeRng, smooth } from '../core/math.ts';
import { heightAt } from '../world/layout.ts';
import type { Parcel } from './parcels.ts';
import type { World } from './world.ts';

export type V3 = [number, number, number];
export type ToyKind = 'teddy' | 'bahn' | 'kreisel' | 'haus' | 'drachen' | 'steine' | 'pferd';
export const TOYS: readonly ToyKind[] = ['bahn', 'teddy', 'kreisel', 'haus', 'drachen', 'pferd', 'steine'];

/* -------------------------------------------------------------- Fabrikplan */

/** Fußböden der vier Etagen, von unten nach oben */
export const FLOOR = [-5.1, 0.1, 5.1, 10.1] as const;
/** Höhe der Rollenbahn über dem Boden */
export const BELT_H = 0.55;
export const LINE_Z = 71;
/** Höhe der Trittbretter an den Arbeitsplätzen */
export const STEP_UP = 0.3;
/** Leiter durch alle Etagen, Rutschstange vom Schlafsaal ins Erdgeschoss */
export const LADDER: readonly [number, number] = [-85.8, 66.2];
export const POLE: readonly [number, number] = [-87.1, 66.5];
export const FUNNEL: V3 = [-67, heightAt(-67, 73.4) + 1.7, 73.4];
export const LIFT: readonly [number, number] = [-99.5, 67.2];
export const LIFT_TOP = 1.05;
export const SPIRAL = { x: -66.4, z: 69.7, r: 1.3, turns: 2.5 };
export const PODIUM: V3 = [-73.5, FLOOR[0] + 0.62, 69.1];
/** Werkskreisel und Krümels Kiste, beide vorn in der Prüfabteilung */
export const STUMP: V3 = [-77.4, FLOOR[0] + 0.62, 73.4];
export const BOX: V3 = [-70.2, FLOOR[0], 73.4];
export const bed = (i: number): V3 => [-96.4 + (i % 5) * 1.98, FLOOR[1] + 0.4 + Math.floor(i / 5) * 1.35, 66];
export const SEATS: readonly (readonly [number, number, number])[] = [[-83.4, 71.6, Math.PI / 2], [-80.6, 71.6, -Math.PI / 2], [-82.7, 70.2, 0.35], [-81.3, 70.2, -0.35]];
const Y = FLOOR.map((f) => f + BELT_H) as [number, number, number, number];
/** Mindestabstand zweier Kartons auf derselben Bahn */
export const GAP = 1.25;

/** Räumlicher Streckenzug mit Bogenlänge */
export class Track {
  readonly pts: V3[];
  readonly len: number;
  private cum = [0];
  constructor(pts: V3[], round = 0) {
    for (let k = 0; k < round; k++) {
      const q: V3[] = [pts[0]!];
      for (let i = 0; i < pts.length - 1; i++) for (const t of [0.25, 0.75]) if ((i || t > 0.5) && (i < pts.length - 2 || t < 0.5)) q.push(pts[i]!.map((v, a) => lerp(v, pts[i + 1]![a]!, t)) as V3);
      q.push(pts[pts.length - 1]!);
      pts = q;
    }
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + Math.hypot(...pts[i]!.map((v, a) => v - pts[i - 1]![a]!)));
    this.len = this.cum[this.cum.length - 1]!;
  }
  at(d: number): V3 {
    let i = 1;
    while (i < this.pts.length - 1 && this.cum[i]! < d) i++;
    const t = clamp((d - this.cum[i - 1]!) / (this.cum[i]! - this.cum[i - 1]! || 1));
    return this.pts[i]!.map((v, a) => lerp(this.pts[i - 1]![a]!, v, t)) as V3;
  }
}

export type StationId = 'post' | 'lesen' | 'plan' | 'kran' | 'säge' | 'drehbank' | 'leim' | 'nähen' | 'stopfen' | 'dusche' | 'malen' | 'test' | 'packen' | 'schleife' | 'siegel';
export type PostId = 'lesen' | 'planen' | 'holz' | 'nähen' | 'malen' | 'testen' | 'packen';
export type Station = { id: StationId; x: number; z: number; floor: number; post: PostId | null; /** Standplatz des Wichtels */ at: readonly [number, number]; time: number | Partial<Record<ToyKind, number>> };
export type Leg = { id: string; track: Track; v: number; next: (k: ToyKind) => string; station?: Station; /** nur ein Karton im ganzen Abschnitt */ lock?: string };

const wood = (k: ToyKind): boolean => k !== 'teddy' && k !== 'drachen';
const st = (id: StationId, x: number, floor: number, post: PostId | null, dx: number, time: Station['time'], dz = 0): Station => ({ id, x, z: LINE_Z, floor, post, at: [x + dx, 69.5 + dz], time });
const spiral: V3[] = Array.from({ length: 81 }, (_, i) => {
  const a = (i / 80) * SPIRAL.turns * TAU;
  return [SPIRAL.x + Math.sin(a) * SPIRAL.r, lerp(Y[2], Y[0], i / 80), SPIRAL.z + Math.cos(a) * SPIRAL.r];
});

/** Weg eines Geschenks, flussabwärts sortiert. Jeder Karton steht immer auf genau einem Abschnitt. */
export const LEGS: Leg[] = (() => {
  const out: Leg[] = [];
  const add = (id: string, next: string | ((k: ToyKind) => string), v: number, pts: V3[], o: { station?: Station; lock?: string; round?: number } = {}) =>
    void out.push({ id, track: new Track(pts, o.round ?? 0), v, next: typeof next === 'string' ? () => next : next, station: o.station, lock: o.lock });
  const line = (id: string, next: string, f: number, a: number, s: Station, lock?: string) => add(id, next, 1.5, [[a, Y[f]!, LINE_Z], [s.x, Y[f]!, LINE_Z]], { station: s, lock });
  const [fx, fy, fz] = FUNNEL;
  add('himmel', 'rohr', 2.6, [[fx + 9, fy + 9, fz + 4.5], [fx + 3, fy + 5.5, fz + 2], [fx, fy + 2.4, fz], [fx, fy, fz]], { round: 3 });
  add('rohr', 'd1', 5.5, [[fx, fy, fz], [fx, FLOOR[3] + 3.4, fz], [fx, FLOOR[3] + 2.4, fz - 1], [fx, FLOOR[3] + 2.2, LINE_Z + 0.4], [fx, FLOOR[3] + 1.7, LINE_Z], [fx, Y[3], LINE_Z]], { round: 2, station: st('post', fx, 3, null, 0, 3.6) });
  line('d1', 'd2', 3, fx, st('lesen', -71.6, 3, 'lesen', 1.35, 6.5));
  line('d2', 'd3', 3, -71.6, st('plan', -81, 3, 'planen', 1.5, 5));
  line('d3', 'd4', 3, -81, st('kran', -90.4, 3, null, 0, 9));
  add('d4', 'rutsche1', 1.5, [[-90.4, Y[3], LINE_Z], [-93.6, Y[3], LINE_Z]]);
  const trap: V3 = [-97.9, 8.75, 72.7];
  add('rutsche1', (k) => (wood(k) ? 'rutsche2' : 'ballon'), 2.6, [[-93.6, Y[3], LINE_Z], [-94.3, Y[3] - 0.1, LINE_Z], [-96.2, 9.1, 72.5], [-97, 8.85, 72.7], trap], { round: 3 });
  add('rutsche2', 'c1', 2.8, [trap, [-100.2, 8.45, 72.3], [-102.4, 8.2, 67.2], [-109.6, 7.45, 67], [-112.4, 6, 67.1], [-113, Y[2], 68.8], [-113, Y[2], LINE_Z]], { round: 3 });
  line('c1', 'c2', 2, -113, st('säge', -109.4, 2, 'holz', 1.5, { bahn: 5, haus: 5, steine: 6, pferd: 5 }));
  line('c2', 'c3', 2, -109.4, st('drehbank', -105.9, 2, 'holz', 1.5, { kreisel: 8, bahn: 4 }));
  line('c3', 'c4', 2, -105.9, st('leim', -102.6, 2, 'holz', 1.5, { bahn: 5, haus: 6, pferd: 6 }));
  add('c4', 'c5', 1.5, [[-102.6, Y[2], LINE_Z], [-96.4, Y[2], LINE_Z]], { lock: 'landeplatz' });
  add('ballon', 'c5', 1.15, [trap, [-97.1, 8.4, 72.2], [-96.4, 7.2, LINE_Z], [-96.4, Y[2], LINE_Z]], { round: 3, lock: 'landeplatz' });
  line('c5', 'c6', 2, -96.4, st('nähen', -93, 2, 'nähen', 1.5, { teddy: 6, drachen: 6 }));
  line('c6', 'c7', 2, -93, st('stopfen', -88.6, 2, 'nähen', 1.5, { teddy: 6, drachen: 4 }));
  line('c7', 'c8', 2, -88.6, st('dusche', -79.4, 2, null, 0, { bahn: 5, haus: 5, steine: 5, pferd: 5, kreisel: 5, drachen: 5 }));
  line('c8', 'c9', 2, -79.4, st('malen', -73.6, 2, 'malen', 1.45, 6));
  add('c9', 'wendel', 1.5, [[-73.6, Y[2], LINE_Z], [SPIRAL.x, Y[2], LINE_Z]]);
  add('wendel', 'a1', 2.6, spiral);
  const zb = SPIRAL.z - SPIRAL.r;
  add('a1', 'a2', 1.5, [[SPIRAL.x, Y[0], zb], [-68.4, Y[0], zb], [-69.8, Y[0], LINE_Z], [PODIUM[0], Y[0], LINE_Z]], { round: 2, station: st('test', PODIUM[0], 0, 'testen', -1.5, 12, -0.3) });
  line('a2', 'a3', 0, PODIUM[0], st('packen', -83, 0, null, 0, 6));
  line('a3', 'a4', 0, -83, st('schleife', -89, 0, 'packen', 1.5, 6));
  line('a4', 'a5', 0, -89, st('siegel', -93.6, 0, 'packen', 1.4, 4));
  add('a5', 'aufzug', 1.5, [[-93.6, Y[0], LINE_Z], [-98.4, Y[0], LINE_Z], [LIFT[0], Y[0], LINE_Z - 0.6], [LIFT[0], Y[0], LIFT[1] + GAP]], { round: 1 });
  add('aufzug', '', 1.6, [[LIFT[0], Y[0], LIFT[1] + GAP], [LIFT[0], Y[0], LIFT[1]], [LIFT[0], LIFT_TOP, LIFT[1]]], { lock: 'aufzug' });
  return out;
})();
const legIndex = new Map(LEGS.map((l, i) => [l.id, i]));
export const legNo = (id: string): number => legIndex.get(id)!;
export const stationTime = (s: Station, k: ToyKind): number => (typeof s.time === 'number' ? s.time : (s.time[k] ?? 0));
/** Laufende Klänge und Meldungen beim Arbeitsbeginn einer Station */
const CUE: Record<StationId, string> = {
  post: 'rohrpost', lesen: 'umschlag', plan: 'zeichnen', kran: 'greifarm', 'säge': 'säge', drehbank: 'drehbank', leim: 'hammer', 'nähen': 'nähmaschine', stopfen: 'stopfen',
  dusche: 'farbdusche', malen: 'pinsel', test: 'probe', packen: 'karton', schleife: 'schleife', siegel: 'stempel',
};

/* ------------------------------------------------------------- Belegschaft */

export type ElfPose = 'steh' | 'geh' | 'arbeit' | 'sitz' | 'liegt' | 'klettert' | 'rutscht' | 'reitet' | 'wink' | 'jubel' | 'schippt' | 'fegt' | 'trägt' | 'staunt' | 'näht' | 'malt' | 'trinkt';
export type ElfHold = '' | 'becher' | 'besen' | 'laterne' | 'buch' | 'ölkanne' | 'klemmbrett' | 'schaufel' | 'löffel' | 'pinsel' | 'hammer';
export type ElfLook = 'bart' | 'zopf' | 'brille' | 'rund' | 'jung';
export type Elf = {
  id: number; name: string; job: string; x: number; y: number; z: number; floor: number; heading: number; goal: number; phase: number; pose: ElfPose; hold: ElfHold;
  /** kurzzeitige Reaktion, überdeckt die Haltung */
  act: ElfPose | null; hue: number; look: ElfLook; size: number; asleep: boolean; ready: boolean; note: string;
  post: PostId | null; /** bedient gerade diese Station */ station: StationId | null; shift: 0 | 1; bed: number; script: Script | null; visible: boolean;
};
type Script = Generator<void, void, void>;
const CREW: [string, PostId, ElfLook, number][] = [
  ['Tinte', 'lesen', 'brille', 0.02], ['Schnörkel', 'lesen', 'bart', 0.6],
  ['Lineal', 'planen', 'brille', 0.55], ['Tüftel', 'planen', 'zopf', 0.1],
  ['Span', 'holz', 'bart', 0.09], ['Astrid', 'holz', 'zopf', 0.33],
  ['Fingerhut', 'nähen', 'zopf', 0.9], ['Knopf', 'nähen', 'rund', 0.75],
  ['Klecks', 'malen', 'jung', 0.47], ['Tupfer', 'malen', 'bart', 0.83],
  ['Hüpf', 'testen', 'rund', 0.14], ['Probine', 'testen', 'zopf', 0.38],
  ['Masche', 'packen', 'rund', 0.96], ['Falz', 'packen', 'brille', 0.52],
];
const SHIFT: readonly (readonly [number, number])[] = [[5, 13.7], [13.3, 22]];
const SLEEP: readonly (readonly [number, number])[] = [[20.6, 4.6], [22.6, 10.5]];
const within = (h: number, a: number, b: number): boolean => (a < b ? h >= a && h < b : h >= a || h < b);
export const NIGHT: readonly [number, number] = [22, 5];

/* -------------------------------------------------------------- Rohstoffe */

export type Rohstoff = 'holz' | 'papier' | 'band' | 'post';
export type Bestand = { menge: number; max: number; /** füllt sich von selbst, bis eine Region liefert */ selbst: boolean };

export class Factory {
  readonly w: World;
  readonly lager: Record<Rohstoff, Bestand> = {
    holz: { menge: 9, max: 12, selbst: true }, papier: { menge: 10, max: 12, selbst: true }, band: { menge: 10, max: 12, selbst: true }, post: { menge: 6, max: 12, selbst: true },
  };
  elves: Elf[] = [];
  readonly apprentice: Elf;
  /** Höhe der Aufzugkabine */
  cabin = Y[0];
  /** Laufzeit in Sekunden, −1 = ruht */
  whistle = -1;
  cocoa = -1;
  topRun = -1;
  surprise = -1;
  /** Tag der letzten falschen Schleife */
  bowDay = -2;
  running = 0;
  made = 0;
  private wish: { hue: number; kind: ToyKind | null } | null = null;
  private spawn = 0;
  private started = false;
  private bag: ToyKind[] = [];
  private rng = makeRng(1224);
  private ladder = -1;
  private seats = new Set<number>();
  private idle = 90;
  private turn = 0;

  constructor(w: World) {
    this.w = w;
    const mk = (name: string, job: string, look: ElfLook, hue: number, o: Partial<Elf> = {}): Elf => {
      const e: Elf = {
        id: this.elves.length, name, job, x: 0, y: 0, z: 68.2, floor: 0, heading: 0, goal: 0, phase: this.elves.length * 2.3, pose: 'steh', hold: '', act: null, hue, look,
        size: look === 'jung' ? 0.86 : look === 'rund' ? 1 : 0.96 + (this.elves.length % 3) * 0.04, asleep: false, ready: false, note: '', post: null, station: null, shift: 0, bed: -1, script: null, visible: true, ...o,
      };
      this.elves.push(e);
      return e;
    };
    CREW.forEach(([name, post, look, hue], i) => {
      const e = mk(name, post, look, hue, { post, shift: (i % 2) as 0 | 1, bed: i });
      e.script = this.life(e);
    });
    const res = (name: string, job: string, look: ElfLook, hue: number, fn: (e: Elf) => Script, o: Partial<Elf> = {}) => {
      const e = mk(name, job, look, hue, o);
      e.script = fn(e);
      return e;
    };
    res('Ruß', 'Kesselmeister', 'bart', 0.07, (e) => this.stoker(e));
    res('Olga', 'Getriebemeisterin', 'zopf', 0.58, (e) => this.oiler(e));
    res('Mandel', 'Kakaoköchin', 'rund', 0.93, (e) => this.cook(e));
    res('Funzel', 'Nachtwache', 'bart', 0.64, (e) => this.watch(e), { bed: 14 });
    this.apprentice = res('Krümel', 'Lehrling', 'jung', 0.3, (e) => this.trainee(e));
    res('Rampus', 'Verlader', 'bart', 0.12, (e) => this.loader(e, -82));
    res('Karla', 'Verladerin', 'zopf', 0.7, (e) => this.loader(e, -75));
  }

  /* ---------------------------------------------------------- Schnittstelle */

  /** Rohstoff anliefern. Gibt zurück, wie viel noch ins Regal passte. */
  auffuellen(stoff: Rohstoff, menge = 1): number {
    const s = this.lager[stoff], n = clamp(menge, 0, s.max - s.menge);
    s.menge += n;
    return n;
  }
  /** Der nächste gemalte Wunsch kommt in dieser Farbe (0…1), auf Wunsch als bestimmtes Spielzeug. */
  lieblingsfarbe(hue: number, kind: ToyKind | null = null): boolean {
    if (!Number.isFinite(hue) || this.wish) return false;
    this.wish = { hue: hue - Math.floor(hue), kind };
    this.spawn = Math.min(this.spawn, 0.5);
    return true;
  }
  /** Dampfpfeife: Dampf steigt auf, alle wachen Wichtel winken. */
  dampfpfeife(): boolean {
    if (this.whistle >= 0) return false;
    this.whistle = 0;
    this.w.emit('dampfpfeife', LIFT[0] - 7);
    return true;
  }
  /** Den Werkskreisel anstoßen: Er büxt aus, Lehrling Krümel hinterher. */
  kreiselAnstossen(): boolean {
    if (this.topRun >= 0 || this.surprise >= 0) return false;
    this.topRun = 0;
    this.w.emit('kreisel', STUMP[0]);
    this.w.chronicle.log('werkstatt', 'In der Geschenkefabrik ist ein Kreisel ausgebüxt. Er kam freiwillig zurück.', 3);
    return true;
  }
  /** Kakaopause: Die Handarbeit ruht kurz, alle bekommen einen Becher. */
  kakaopause(): boolean {
    if (this.cocoa >= 0) return false;
    this.cocoa = 0;
    this.w.emit('kakao', -79);
    return true;
  }
  /** Lehrling Krümel wird versehentlich eingepackt und hüpft als Überraschung wieder heraus. */
  ueberraschungspaket(): boolean {
    if (this.surprise >= 0 || this.topRun >= 0) return false;
    this.surprise = 0;
    this.w.emit('überraschung', BOX[0]);
    this.w.chronicle.log('werkstatt', 'Lehrling Krümel wurde versehentlich eingepackt. Er fand die Schleife schön.', 4);
    return true;
  }

  /* -------------------------------------------------------- Weg der Päckchen */

  on(i: number): Parcel[] {
    return this.w.parcels.list.filter((p) => p.state === 'werk' && p.leg === i).sort((a, b) => b.d - a.d);
  }
  private tail(i: number): number {
    let m = Infinity;
    for (const p of this.w.parcels.list) if (p.state === 'werk' && p.leg === i) m = Math.min(m, p.d);
    return m;
  }
  private free(i: number, k: ToyKind): boolean {
    const leg = LEGS[i]!;
    if (this.tail(i) < GAP - 1e-6) return false;
    if (!leg.lock) return true;
    if (LEGS.some((l, j) => l.lock === leg.lock && this.tail(j) < Infinity)) return false;
    if (leg.id === 'aufzug') return this.cabin - Y[0] < 0.01;
    return this.tail(legNo(leg.next(k))) >= GAP;
  }

  private flow(dt: number, manned: (s: Station) => boolean): void {
    let moving = 0;
    for (let i = LEGS.length - 1; i >= 0; i--) {
      const leg = LEGS[i]!, L = leg.track.len;
      let max = -1;
      for (const p of this.on(i)) {
        const next = leg.next(p.kind);
        if (max < 0) max = leg.station || !next ? L : L + Math.min(0, this.tail(legNo(next)) - GAP);
        const n = Math.max(p.d, Math.min(max, p.d + leg.v * dt));
        if (n > p.d + 1e-5) moving = 1;
        p.d = n;
        max = n - GAP;
        if (n < L - 1e-6) continue;
        const s = leg.station, need = s ? stationTime(s, p.kind) * (s.id === 'schleife' && p.oops ? 1.9 : 1) : 0;
        if (s && need > 0 && p.u < 1) {
          if (!manned(s)) continue;
          if (p.u === 0) this.begin(p, s);
          p.u = Math.min(1, p.u + dt / need);
          moving = 1;
          continue;
        }
        if (!next) {
          if (this.w.parcels.toBelt(p)) this.made++;
        } else if (this.free(legNo(next), p.kind)) {
          p.leg = legNo(next);
          p.d = 0;
          p.u = 0;
          if (next === 'aufzug') this.w.emit('aufzug', LIFT[0]);
        }
      }
    }
    const up = this.on(LEGS.length - 1)[0];
    // Erst wieder hinab, wenn das Päckchen ganz von der Plattform gerollt ist
    const leaving = this.w.parcels.list.some((p) => p.state === 'band' && p.belt < 1.2);
    this.cabin = up ? this.position(up)[1] : leaving ? this.cabin : approach(this.cabin, Y[0], dt * 2);
    this.running = approach(this.running, moving, dt * 1.5);
  }
  /** Eine Station beginnt; hier wird Material wirklich verbraucht. */
  private begin(p: Parcel, s: Station): void {
    const take = (r: Rohstoff) => {
      const b = this.lager[r];
      if (b.menge < 1) return false;
      b.menge--;
      return true;
    };
    if (s.id === 'kran' && wood(p.kind)) take('holz');
    if (s.id === 'packen') p.paper = take('papier');
    if (s.id === 'schleife') {
      p.ribbon = take('band');
      if (p.oops) {
        this.bowDay = this.w.day;
        this.w.chronicle.log('werkstatt', 'Schleifenunfall in der Geschenkefabrik: Sie war größer als das Päckchen. Niemand wurde verschnürt.', 3);
      }
    }
    if (this.started) this.w.emit(CUE[s.id], s.x);
  }
  private order(): void {
    const hue = this.wish?.hue ?? HUES[this.rng.int(HUES.length)]!;
    if (!this.bag.length) this.bag = [...TOYS];
    let kind = this.wish?.kind ?? null;
    if (kind) this.bag = this.bag.filter((k) => k !== kind);
    else kind = this.bag.splice(this.started ? this.rng.int(this.bag.length) : 0, 1)[0]!;
    if (!this.w.parcels.order(kind, hue, this.rng() < 0.12)) return;
    this.lager.post.menge = Math.max(0, this.lager.post.menge - 1);
    this.wish = null;
    // Je voller Rampe und Halle, desto gemächlicher; ohne Holz oder Post halbes Tempo
    this.spawn = (13 + this.w.parcels.stock * 0.55) * (this.lager.holz.menge < 1 || this.lager.post.menge < 1 ? 2 : 1);
  }
  position(p: Parcel): V3 {
    return LEGS[p.leg]!.track.at(p.d);
  }
  /** Drehung des Kartons: Auf der Wendelrutsche dreht er sich mit, auf der Bahn danach wieder nach vorn. */
  yaw(p: Parcel): number {
    const l = LEGS[p.leg]!;
    if (l.id === 'wendel') return (p.d / l.track.len) * SPIRAL.turns * TAU;
    return l.id === 'a1' ? Math.PI * (1 + smooth(0.4, 4.4, p.d)) : 0;
  }
  station(p: Parcel): Station | null {
    const l = LEGS[p.leg]!;
    return l.station && p.d >= l.track.len - 1e-6 && stationTime(l.station, p.kind) > 0 ? l.station : null;
  }
  at(id: StationId): Parcel | null {
    const i = LEGS.findIndex((l) => l.station?.id === id);
    const p = this.on(i)[0];
    return p && this.station(p) ? p : null;
  }

  step(dt: number): void {
    const w = this.w, h = w.hour;
    if (!this.started) this.prewarm();
    for (const k of ['whistle', 'cocoa', 'topRun', 'surprise'] as const) if (this[k] >= 0) this[k] += dt;
    if (this.whistle > 3.4) this.whistle = -1;
    if (this.cocoa > 13) this.cocoa = -1;
    if (this.topRun > TOP_RUN) this.topRun = -1;
    if (this.surprise > SURPRISE) this.surprise = -1;
    this.refill(dt);
    const day = !within(h, ...NIGHT);
    this.spawn -= dt;
    if (day && this.spawn <= 0 && w.parcels.count('werk') < 13) this.order();
    if (day && (this.idle -= dt) <= 0 && this.topRun < 0 && this.surprise < 0) {
      this.idle = this.rng.range(150, 240);
      if (this.turn++ % 2) this.ueberraschungspaket();
      else this.kreiselAnstossen();
    }
    this.flow(dt, (s) => !s.post || (this.cocoa < 0 && this.elves.some((e) => e.ready && e.station === s.id)));
    for (const e of this.elves) {
      if (e.script?.next().done) e.script = null;
      e.phase += dt * (e.pose === 'geh' || e.pose === 'klettert' ? 7.2 : 1);
      e.heading = angleDamp(e.heading, e.goal, 7, dt);
      e.act = null;
      if (e.asleep || ['geh', 'klettert', 'rutscht', 'liegt'].includes(e.pose) || e === this.apprentice) continue;
      if (this.whistle > 0.15 * (e.id % 5)) e.act = 'jubel';
      else if (this.cocoa > 0.6 && this.cocoa < 12.4) e.act = 'trinkt';
    }
  }
  private refill(dt: number): void {
    for (const s of Object.values(this.lager)) if (s.selbst) s.menge = Math.min(s.max, s.menge + dt / 13);
  }
  /** Beim ersten Blick soll die Bahn schon laufen: Anlauf im Zeitraffer, ohne die Weltzeit zu bewegen. */
  private prewarm(): void {
    const dt = 0.05;
    for (let t = 0; t < 230; t += dt) {
      this.spawn -= dt;
      if (this.spawn <= 0 && this.w.parcels.count('werk') < 12) this.order();
      this.refill(dt);
      this.flow(dt, () => true);
      this.w.parcels.belt(dt);
    }
    this.started = true;
    this.spawn = 5;
  }

  /* ---------------------------------------------------------------- Skripte */

  private *to(e: Elf, x: number, z: number, v = 1.9): Script {
    if (Math.hypot(x - e.x, z - e.z) < 0.02) return;
    const was = e.pose;
    e.pose = 'geh';
    e.goal = Math.atan2(x - e.x, z - e.z);
    let last = this.w.time;
    for (;;) {
      yield;
      const dt = this.w.time - last, d = Math.hypot(x - e.x, z - e.z), s = v * dt;
      last = this.w.time;
      if (d <= s) break;
      e.x += ((x - e.x) / d) * s;
      e.z += ((z - e.z) / d) * s;
    }
    e.x = x;
    e.z = z;
    e.pose = was === 'geh' ? 'steh' : was;
  }
  private *rise(e: Elf, y: number, v: number, pose: ElfPose): Script {
    const was = e.pose;
    e.pose = pose;
    let last = this.w.time;
    while (Math.abs(e.y - y) > 1e-4) {
      yield;
      e.y = approach(e.y, y, v * (this.w.time - last));
      last = this.w.time;
    }
    e.pose = was;
  }
  /** Gang hinter den Bahnen; jeder hält seine eigene Spur. */
  private lane(e: Elf): number {
    return 68 + (e.id % 4) * 0.14;
  }
  private *go(e: Elf, floor: number, x: number, z: number): Script {
    e.hold = e.hold === 'laterne' ? 'laterne' : '';
    e.pose = 'steh';
    if (e.y !== FLOOR[e.floor]) yield* this.rise(e, FLOOR[e.floor]!, 1.6, 'steh');
    if (floor !== e.floor || Math.abs(x - e.x) > 1.2) yield* this.to(e, e.x, this.lane(e));
    if (e.floor === 1 && floor === 0) {
      yield* this.to(e, POLE[0], this.lane(e));
      yield* this.to(e, POLE[0], POLE[1] + 0.22);
      e.goal = Math.PI;
      yield* this.rise(e, FLOOR[0], 3.6, 'rutscht');
      e.floor = 0;
      yield* this.to(e, POLE[0], this.lane(e));
    } else if (floor !== e.floor) {
      const queue = LADDER[0] + (floor > e.floor ? -0.9 : 0.9) - (e.id % 3) * 0.35 * Math.sign(floor - e.floor);
      yield* this.to(e, queue, this.lane(e));
      while (this.ladder >= 0) yield;
      this.ladder = e.id;
      yield* this.to(e, LADDER[0], this.lane(e));
      yield* this.to(e, LADDER[0], LADDER[1] + 0.34);
      e.goal = Math.PI;
      yield* this.rise(e, FLOOR[floor]!, 2.3, 'klettert');
      e.floor = floor;
      yield* this.to(e, LADDER[0], this.lane(e));
      this.ladder = -1;
      if (floor === 0 && x > LADDER[0]) yield* this.to(e, x, this.lane(e));
    }
    if (Math.abs(x - e.x) > 0.02) yield* this.to(e, x, this.lane(e));
    yield* this.to(e, x, z);
  }
  private put(e: Elf, floor: number, x: number, z: number, heading = 0): void {
    e.floor = floor;
    e.x = x;
    e.y = FLOOR[floor]!;
    e.z = z;
    e.heading = e.goal = heading;
  }

  private *life(e: Elf): Script {
    const h0 = this.w.hour;
    const duty = () => within(this.w.hour, ...SHIFT[e.shift]!);
    const tired = () => !duty() && within(this.w.hour, ...SLEEP[e.shift]!);
    if (duty()) {
      const s = this.pick(e);
      this.put(e, s.floor, s.at[0], s.at[1]);
    } else if (tired()) {
      const b = bed(e.bed);
      this.put(e, 1, b[0], b[2]);
      e.y = b[1];
      e.pose = 'liegt';
      e.asleep = true;
      while (tired()) yield;
      yield* this.getUp(e);
    } else this.put(e, 1, -84 + e.bed * 0.6, 68.2);
    let breakDay = within(h0, ...SHIFT[e.shift]!) ? this.w.day : -1;
    for (;;) {
      if (duty()) {
        const start = SHIFT[e.shift]![0] + 2.6 + (e.bed >> 1) * 0.75;
        // Ein angefangenes Stück wird noch fertig gemacht
        while (duty() || (e.ready && this.at(e.station!)?.u)) {
          const s = this.pick(e);
          if (!e.ready || e.station !== s.id) {
            e.ready = false;
            const mate = this.elves.find((o) => o !== e && o.post === e.post && o.ready);
            if (mate) {
              // Schichtwechsel: warten, winken, übernehmen
              yield* this.go(e, s.floor, s.at[0] + 1.15, s.at[1] - 0.5);
              e.pose = 'wink';
              e.goal = -Math.PI / 2;
              while (mate.ready && (duty() || this.at(s.id)?.u)) yield;
              e.pose = 'steh';
              yield* this.w.wait(1.2);
              continue;
            }
            yield* this.go(e, s.floor, s.at[0], s.at[1]);
            if (s.id !== 'test') yield* this.rise(e, FLOOR[s.floor]! + STEP_UP, 1.6, 'steh');
          }
          e.ready = true;
          e.station = s.id;
          const p = this.at(s.id);
          this.labour(e, s, p);
          if (!p && this.w.hour > start && this.w.hour < start + 2 && breakDay !== this.w.day) {
            breakDay = this.w.day;
            e.ready = false;
            yield* this.drink(e, 12);
          }
          yield;
        }
        e.ready = false;
        e.pose = 'wink';
        yield* this.w.wait(0.8);
        e.pose = 'steh';
      } else if (tired()) {
        const b = bed(e.bed);
        yield* this.go(e, 1, b[0], 67.25);
        e.goal = Math.PI;
        yield* this.rise(e, b[1], 1.7, 'klettert');
        yield* this.to(e, b[0], b[2], 1.4);
        e.pose = 'liegt';
        yield* this.w.wait(2.5);
        e.asleep = true;
        e.note = 'schläft';
        while (tired()) yield;
        yield* this.getUp(e);
      } else yield* this.leisure(e, duty, tired);
    }
  }
  private *getUp(e: Elf): Script {
    e.asleep = false;
    yield* this.w.wait(0.6 + (e.bed % 7) * 1.1);
    e.pose = 'steh';
    e.goal = 0;
    yield* this.to(e, e.x, 67.25, 1.2);
    e.goal = Math.PI;
    yield* this.rise(e, FLOOR[1], 1.9, 'klettert');
    e.goal = 0;
    e.pose = 'jubel';
    yield* this.w.wait(1.3);
    e.pose = 'steh';
  }
  /** Wo wird der Wichtel gerade gebraucht? Weiter vorn im Ablauf geht vor. */
  private pick(e: Elf): Station {
    const mine = LEGS.map((l) => l.station).filter((s): s is Station => s?.post === e.post);
    for (const s of [...mine].reverse()) if (this.at(s.id)) return s;
    let best = mine.find((s) => Math.abs(s.at[0] - e.x) < 0.05 && s.floor === e.floor) ?? mine[0]!, bd = Infinity;
    for (const p of this.w.parcels.list) {
      if (p.state !== 'werk') continue;
      for (const s of mine) {
        const l = LEGS[p.leg]!;
        if (l.station === s && stationTime(s, p.kind) > 0 && l.track.len - p.d < bd) {
          bd = l.track.len - p.d;
          best = s;
        }
      }
    }
    return best;
  }
  /** Haltung am Arbeitsplatz, abhängig vom Stück vor der Nase */
  private labour(e: Elf, s: Station, p: Parcel | null): void {
    e.goal = p ? Math.atan2(s.x - e.x, LINE_Z - e.z) * 0.8 : 0;
    e.hold = '';
    e.y = FLOOR[s.floor]! + (s.id === 'test' ? 0 : STEP_UP);
    e.x = s.at[0];
    e.z = s.at[1];
    e.note = p ? `${s.id}: ${p.kind}` : 'wartet auf das nächste Stück';
    if (!p) {
      e.pose = 'steh';
      return;
    }
    const work = p.u > 0 && p.u < 1;
    if (s.id === 'test') {
      const t = testPose(p);
      e.goal = 0.9;
      e.pose = t.stage < 0 ? 'steh' : p.kind === 'drachen' || p.kind === 'kreisel' ? 'staunt' : 'arbeit';
      if (p.kind === 'pferd') {
        // Aufsitzen, Probereiten, absteigen
        const on = smooth(0.13, 0.22, p.u) * (1 - smooth(0.8, 0.88, p.u));
        if (on > 0) {
          e.x = lerp(s.at[0], PODIUM[0], on);
          e.z = lerp(s.at[1], PODIUM[2], on);
          e.y = lerp(FLOOR[0], PODIUM[1] + 0.42 + t.rz * 0.1, on) + Math.sin(on * Math.PI) * 0.5;
          e.goal = Math.PI / 2;
          e.pose = 'reitet';
        }
      } else if (p.kind === 'teddy' && t.stage >= 0) e.pose = p.u > 0.45 && p.u < 0.75 ? 'jubel' : 'arbeit';
    } else if (s.id === 'malen') {
      e.pose = 'malt';
      e.hold = 'pinsel';
    } else if (s.id === 'leim') {
      e.pose = 'arbeit';
      e.hold = 'hammer';
    } else if (s.id === 'nähen') e.pose = 'näht';
    else if (s.id === 'schleife' && p.oops && p.u < 0.5) e.pose = p.u > 0.2 ? 'staunt' : 'arbeit';
    else e.pose = 'arbeit';
    if (!work) e.pose = 'steh';
  }
  private *drink(e: Elf, sec: number, until: () => boolean = () => false): Script {
    const i = SEATS.findIndex((_, k) => !this.seats.has(k));
    if (i < 0) {
      yield* this.w.wait(1);
      return;
    }
    this.seats.add(i);
    const [x, z, a] = SEATS[i]!;
    yield* this.go(e, 1, x, i < 2 ? 69 : z);
    yield* this.to(e, x, z);
    e.goal = a;
    e.pose = 'sitz';
    e.hold = 'becher';
    e.note = 'trinkt Kakao';
    const end = this.w.time + sec;
    while (this.w.time < end && !until()) yield;
    e.pose = 'steh';
    e.hold = '';
    if (i < 2) yield* this.to(e, x, 69);
    this.seats.delete(i);
  }
  private *leisure(e: Elf, duty: () => boolean, tired: () => boolean): Script {
    const stop = () => duty() || tired();
    const what = this.rng.int(4);
    const linger = (sec: number, w: World): Script => (function* () {
      const end = w.time + sec;
      while (w.time < end && !stop()) yield;
    })();
    if (what === 0) yield* this.drink(e, this.rng.range(16, 28), stop);
    else if (what === 1) {
      yield* this.go(e, 1, -74.6 + (e.id % 5) * 1.1, 69.4 + (e.id % 2) * 0.5);
      e.goal = Math.PI + (e.id % 2 ? 0.5 : -0.5);
      e.pose = 'staunt';
      e.note = 'schaut der Murmelbahn zu';
      yield* linger(this.rng.range(14, 24), this.w);
    } else if (what === 2) {
      yield* this.go(e, 1, -92 + this.rng() * 5, 70.4);
      e.pose = 'sitz';
      e.hold = 'buch';
      e.goal = 0.3;
      e.note = 'liest ein Buch über sehr große Leute';
      yield* linger(this.rng.range(16, 28), this.w);
    } else {
      const x = this.rng.range(-91, -72);
      yield* this.go(e, 1, x, this.lane(e));
      e.hold = 'besen';
      e.note = 'fegt';
      for (let i = 0; i < 4 && !stop(); i++) {
        e.pose = 'fegt';
        e.goal = i % 2 ? 1.2 : -1.2;
        yield* linger(2.6, this.w);
        if (!stop()) yield* this.to(e, clamp(e.x + (i % 2 ? 0.9 : -0.9), -91, -72), e.z, 1);
      }
    }
    e.pose = 'steh';
    e.hold = '';
  }

  private *stoker(e: Elf): Script {
    this.put(e, 0, -105.6, 69.6, 0);
    for (;;) {
      if (within(this.w.hour, 22.3, 5)) {
        yield* this.to(e, -112.4, 69.4);
        e.pose = 'sitz';
        e.goal = 0.7;
        yield* this.w.wait(3);
        e.asleep = true;
        while (within(this.w.hour, 22.3, 5)) yield;
        e.asleep = false;
      }
      e.pose = 'steh';
      yield* this.to(e, -105.2, 70.2);
      e.goal = -Math.PI / 2;
      e.hold = 'schaufel';
      e.pose = 'schippt';
      yield* this.w.wait(11);
      e.pose = 'steh';
      e.hold = '';
      yield* this.to(e, -110.6, 70.6);
      e.goal = Math.PI;
      e.pose = 'staunt';
      yield* this.w.wait(5);
      e.goal = 0;
      e.hold = 'becher';
      e.pose = 'steh';
      yield* this.w.wait(6);
      e.hold = '';
    }
  }
  private *oiler(e: Elf): Script {
    this.put(e, 1, -104, 69.6, Math.PI);
    for (;;) {
      if (within(this.w.hour, 21.6, 5.4)) {
        yield* this.to(e, -103, 70.4);
        e.pose = 'sitz';
        e.goal = -0.5;
        yield* this.w.wait(3);
        e.asleep = true;
        while (within(this.w.hour, 21.6, 5.4)) yield;
        e.asleep = false;
      }
      for (const x of [-111.6, -107.4, -104]) {
        e.pose = 'steh';
        e.hold = 'ölkanne';
        yield* this.to(e, x, 69.4, 1.5);
        e.goal = Math.PI;
        e.pose = 'arbeit';
        yield* this.w.wait(5);
        e.goal = 0;
        e.pose = 'steh';
        yield* this.w.wait(2.5);
      }
    }
  }
  private *cook(e: Elf): Script {
    this.put(e, 1, -78.6, 68.6, Math.PI);
    for (;;) {
      if (within(this.w.hour, 21.8, 5)) {
        yield* this.to(e, -77.2, 70.9);
        e.pose = 'sitz';
        e.hold = '';
        e.goal = -0.6;
        yield* this.w.wait(3);
        e.asleep = true;
        while (within(this.w.hour, 21.8, 5)) yield;
        e.asleep = false;
      }
      e.pose = 'steh';
      yield* this.to(e, -78.6, 68.3);
      e.goal = Math.PI * 0.75;
      e.hold = 'löffel';
      e.pose = 'arbeit';
      yield* this.w.wait(13);
      e.pose = 'steh';
      e.hold = 'becher';
      yield* this.to(e, -79.4, 70.4, 1.4);
      e.goal = -Math.PI / 2;
      yield* this.w.wait(4);
    }
  }
  private *watch(e: Elf): Script {
    const on = () => within(this.w.hour, 21.4, 5.6);
    const b = bed(e.bed);
    let inBed = !on();
    this.put(e, 1, b[0], inBed ? b[2] : 68.2);
    for (;;) {
      if (inBed) {
        e.y = b[1];
        e.pose = 'liegt';
        e.asleep = true;
        while (!on()) yield;
        yield* this.getUp(e);
        inBed = false;
      }
      e.hold = 'laterne';
      e.note = 'macht die Nachtrunde';
      for (const [f, x] of [[1, -72], [2, -76], [2, -104], [3, -72], [3, -92], [2, -88], [1, -80], [0, -88], [0, -74]] as const) {
        if (!on()) break;
        yield* this.go(e, f, x, 68.9);
        e.goal = 0;
        yield* this.w.wait(3.5);
      }
      if (!on()) {
        e.hold = '';
        yield* this.go(e, 1, b[0], 67.25);
        e.goal = Math.PI;
        yield* this.rise(e, b[1], 1.7, 'klettert');
        yield* this.to(e, b[0], b[2], 1.4);
        inBed = true;
      }
    }
  }
  private *loader(e: Elf, x: number): Script {
    e.x = x;
    e.y = 0.72;
    e.z = 57.05;
    e.heading = e.goal = Math.PI;
    for (;;) {
      const t = this.w.rail.trains[1]!, busy = t.state === 'hält' && t.stop === 'werkstatt';
      e.pose = busy ? 'arbeit' : 'steh';
      e.hold = !busy && Math.sin(this.w.time * 0.05 + x) > 0.2 ? 'becher' : '';
      yield;
    }
  }
  private *trainee(e: Elf): Script {
    this.put(e, 0, STUMP[0] + 0.95, STUMP[2]);
    const home: XYZ = [STUMP[0] + 0.95, STUMP[2]];
    for (;;) {
      if (this.topRun >= 0) {
        e.asleep = false;
        e.y = FLOOR[0];
        e.pose = 'jubel';
        e.goal = -Math.PI / 2;
        yield* this.to(e, ...home, 3);
        while (this.topRun >= 0 && this.topRun < 1) yield;
        e.pose = 'geh';
        while (this.topRun >= 0 && this.topRun < TOP_CATCH) {
          const p = topPath(Math.max(0, this.topRun - 0.75)), q = topPath(Math.max(0, this.topRun - 0.6));
          e.x = p[0];
          e.z = p[2];
          if (Math.hypot(q[0] - p[0], q[2] - p[2]) > 0.005) e.goal = Math.atan2(q[0] - p[0], q[2] - p[2]);
          yield;
        }
        // Eingefangen: zurück auf den Baumstumpf tragen
        e.pose = 'trägt';
        yield* this.to(e, ...home, 1.9);
        e.goal = -Math.PI / 2;
        e.pose = 'arbeit';
        while (this.topRun >= 0) yield;
        e.pose = 'wink';
        yield* this.w.wait(1.5);
      } else if (this.surprise >= 0) {
        e.asleep = false;
        e.y = FLOOR[0];
        yield* this.to(e, BOX[0] - 1, BOX[2], 4.5);
        e.goal = Math.PI / 2;
        e.pose = 'staunt';
        while (this.surprise >= 0 && this.surprise < 2.6) yield;
        const hop = function* (self: Factory, t0: number, t1: number, x0: number, x1: number): Script {
          while (self.surprise >= 0 && self.surprise < t1) {
            const k = clamp((self.surprise - t0) / (t1 - t0));
            e.x = lerp(x0, x1, k);
            e.y = FLOOR[0] + 0.08 * (x1 > x0 ? k : 1 - k) + Math.sin(k * Math.PI) * 1.05;
            yield;
          }
          e.x = x1;
        };
        e.pose = 'jubel';
        yield* hop(this, 2.6, 3.4, BOX[0] - 1, BOX[0]);
        e.pose = 'sitz';
        e.goal = 0;
        while (this.surprise >= 0 && this.surprise < 10) yield;
        e.pose = 'jubel';
        e.y = FLOOR[0] + 0.3;
        while (this.surprise >= 0 && this.surprise < 13.2) yield;
        yield* hop(this, 13.2, 14, BOX[0], BOX[0] - 1);
        e.y = FLOOR[0];
        while (this.surprise >= 0) yield;
      } else if (within(this.w.hour, 21.5, 5.2)) {
        if (!e.asleep) {
          e.pose = 'steh';
          yield* this.to(e, BOX[0] - 1, BOX[2]);
          e.x = BOX[0];
          e.y = FLOOR[0] + 0.08;
          e.pose = 'sitz';
          e.goal = 0;
          e.asleep = true;
        }
        yield;
      } else {
        if (e.asleep) {
          e.asleep = false;
          e.x = BOX[0] - 1;
          e.y = FLOOR[0];
        }
        e.pose = 'steh';
        yield* this.to(e, ...home);
        e.goal = -Math.PI / 2;
        e.pose = Math.sin(this.w.time * 0.23) > 0.2 ? 'arbeit' : 'staunt';
        yield;
      }
    }
  }
  asleepCount(): number {
    return this.elves.reduce((n, e) => n + (e.asleep ? 1 : 0), 0);
  }
}
type XYZ = [number, number];

/** Papierfarben der Päckchen; Rot bleibt der Schleife vorbehalten. */
const HUES = [0.075, 0.13, 0.3, 0.42, 0.52, 0.6, 0.74, 0.9] as const;

/* ------------------------------------------------------- Kleine Aufführungen */

export const TOP_RUN = 17;
const TOP_CATCH = 11.5;
const SURPRISE = 15;
/** Bahn des ausgebüxten Kreisels über den Hallenboden */
function topPath(t: number): V3 {
  const s = smooth(0, 11.5, t) * 0.93, x = STUMP[0] - 7.6 * (1 - Math.cos(s * TAU));
  // Freie Gasse zwischen Rollenbahn und Packtisch; davor und dahinter darf er schlingern
  const lane = lerp(STUMP[2], 72.62, smooth(0, 0.12, s)), sway = lerp(0.06, 0.3, smooth(2.2, 4, Math.abs(x + 82.6)));
  return [x, FLOOR[0] + 0.02, lane + Math.sin(s * TAU * 3) * sway * smooth(0, 0.12, s)];
}
/** Lage des Werkskreisels; `spin` Umdrehungen, `lean` Neigung */
export function topPose(f: Factory): { pos: V3; spin: number; lean: number } {
  const t = f.topRun;
  const spin = f.w.time * 9;
  if (t < 0) return { pos: STUMP, spin, lean: 0.06 };
  if (t < 0.7) {
    const k = t / 0.7, q = topPath(0.7);
    return { pos: [lerp(STUMP[0], q[0], k), lerp(STUMP[1], FLOOR[0] + 0.02, k * k) + Math.sin(k * Math.PI) * 0.4, lerp(STUMP[2], q[2], k)], spin, lean: 0.1 };
  }
  if (t < TOP_CATCH) return { pos: topPath(t), spin, lean: 0.12 + 0.35 * smooth(9, TOP_CATCH, t) };
  const e = f.apprentice, held: V3 = [e.x + Math.sin(e.heading) * 0.42, e.y + 0.62, e.z + Math.cos(e.heading) * 0.42];
  const up = smooth(TOP_CATCH, TOP_CATCH + 0.5, t), down = smooth(TOP_RUN - 1, TOP_RUN - 0.2, t), g = topPath(TOP_CATCH);
  const m = held.map((v, a) => lerp(lerp(g[a]!, v, up), STUMP[a]!, down)) as V3;
  // In der Hand steht er still; beim Loslassen dreht er weich in den laufenden Takt zurück
  const held0 = spin - (t - TOP_CATCH) * 9, rest = ((TOP_RUN - TOP_CATCH) * 9) % TAU, k = clamp((t - TOP_RUN + 0.8) / 0.8, 0, 1);
  return { pos: m, spin: held0 + rest * k * k, lean: 0.47 * (1 - up) + 0.06 * down };
}

/** Bewegung des Spielzeugs auf dem Prüfpodest relativ zum Karton. stage −1 = noch oder wieder im Karton. */
export function testPose(p: Parcel): { x: number; y: number; z: number; ry: number; rz: number; stage: number } {
  const u = p.u, a = smooth(0, 0.11, u), b = smooth(0.89, 1, u), k = a * (1 - b);
  const o = { x: 0, y: k * (PODIUM[1] - Y[0] - 0.08) + (Math.sin(a * Math.PI) + Math.sin(b * Math.PI)) * 0.9, z: k * (PODIUM[2] - LINE_Z), ry: 0, rz: 0, stage: -1 };
  if (u <= 0.11 || u >= 0.89) return o;
  const t = (u - 0.11) / 0.78, env = smooth(0, 0.12, t) * (1 - smooth(0.88, 1, t));
  o.stage = t;
  switch (p.kind) {
    case 'kreisel':
      o.ry = smooth(0, 1, t) * TAU * 14;
      o.x = Math.sin(t * TAU * 2) * 0.3 * env;
      o.z += (1 - Math.cos(t * TAU * 2)) * 0.12 * env;
      o.rz = 0.1 * env * Math.sin(t * TAU * 5);
      break;
    case 'bahn': {
      const c = t * TAU * 2;
      o.x = Math.sin(c) * 0.42 * env;
      o.z += (Math.cos(c) - 1) * 0.2 * env;
      o.ry = 0.5 * Math.sin(c * 1) * env;
      break;
    }
    case 'pferd':
      o.rz = Math.sin(t * TAU * 5) * 0.24 * env;
      break;
    case 'drachen':
      o.y += (1.7 + Math.sin(t * TAU * 2) * 0.2) * smooth(0, 0.3, t) * (1 - smooth(0.7, 1, t));
      o.x = Math.sin(t * TAU * 1.5) * 0.6 * env;
      o.rz = Math.sin(t * TAU * 3) * 0.3 * env;
      break;
    case 'teddy':
      o.y += Math.abs(Math.sin(t * TAU * 3)) * 0.75 * env;
      o.ry = Math.sin(t * TAU) * 0.5 * env;
      break;
    case 'haus':
      o.ry = smooth(0.1, 0.9, t) * TAU;
      break;
    case 'steine':
      o.rz = Math.sin(t * TAU * 4) * 0.13 * env;
      o.ry = Math.sin(t * TAU * 2) * 0.4 * env;
  }
  return o;
}
