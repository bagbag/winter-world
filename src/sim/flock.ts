import type { World } from './world.ts';

/**
 * Zwanzig Vögel, die über das ganze Land ziehen. Sie sitzen auf dem Bahnhof und fliegen auf, wenn ein Zug abfährt: zur Futterzeit in
 * Oma Trudes Garten, sonst eine Runde über das Meer. Nachts schlafen sie auf dem Draht vor Klemmenau.
 * Gemerkt wird nur, von wo nach wo sie wann aufbrachen. Alles andere folgt daraus, deshalb passt jede Lage zu jedem Augenblick.
 */
export type Roost = 'bahnhof' | 'garten' | 'draht';
export type Bird = { x: number; y: number; z: number; heading: number; flying: boolean; /** Hängt kopfüber */ over: boolean; /** 0…1, unterwegs mehr als 0 */ way: number };
type V3 = readonly [x: number, y: number, z: number];

export const BIRDS = 20;
/** Dieser eine hängt immer verkehrt herum, und immer an derselben Stelle. */
export const TWIST = 7;
const range = (n: number, f: (i: number) => V3): V3[] => Array.from({ length: n }, (_, i) => f(i));
/** Draht vom vorletzten zum letzten Mast der Fernleitung (regions/klemmenau/umspannwerk/lage.ts), südliche Seite. `flock.test.ts` prüft ihn. */
const WIRE = { from: [149, 8.35, -25.7], to: [132, 7.13, -23.7], sag: 0.95 } as const;
const wire = (t: number): V3 => [0, 1, 2].map((k) => WIRE.from[k]! + (WIRE.to[k]! - WIRE.from[k]!) * t - (k === 1 ? WIRE.sag * 4 * t * (1 - t) - 0.05 : 0)) as unknown as V3;
/** Platz je Vogel. Bahnhof: elf auf dem Ortsschild am Westende des Bahnsteigs, neun auf der Dachkante zum Gleis. Garten: Zaun zur Straße und Dachfirst der Laube. */
const SEATS: Readonly<Record<Roost, readonly V3[]>> = {
  bahnhof: [...range(11, (i) => [-29.8 + i * 0.24, 2.09, 44.55]), ...range(9, (i) => [-28.3 + i * 0.31, 3.24, 46.4])],
  garten: [...range(11, (i) => [-9 + (i < 5 ? -2.55 + i * 0.3 : -0.9 + i * 0.3), 0.66, 67.12]), ...range(9, (i) => [-10.62, 3.17, 67.5 + i * 0.27])],
  draht: range(BIRDS, (i) => wire(0.22 + i * 0.026)),
};
/** So viel tiefer hängen die Füße des Verkehrten: unter dem Schild, unter der Zaunlatte, unter dem Draht */
const UNDER: Readonly<Record<Roost, number>> = { bahnhof: 0.76, garten: 0.26, draht: 0.12 };
const OUTWARD: Readonly<Record<Roost, number>> = { bahnhof: 0, garten: Math.PI, draht: -0.1 };

const WEST: V3 = [-27, 6.5, 52];
/** Wegpunkte zwischen den Plätzen, hoch genug über Dächern, Kränen und Hängen */
const WAYS: Readonly<Record<string, readonly V3[]>> = {
  'bahnhof>garten': [WEST, [-20, 9, 60], [-6, 9, 74], [-6, 6, 72]],
  'garten>bahnhof': [[-10, 6, 62], [-18, 8, 56], [-25, 6.5, 48]],
  'bahnhof>bahnhof': [WEST, [-30, 10, 74], [-26, 13, 104], [-8, 13, 132], [16, 12, 134], [30, 11, 112], [24, 9.5, 88], [6, 8, 72], [-10, 9, 60], [-26, 7, 50]],
  'bahnhof>draht': [WEST, [-6, 12, 62], [30, 15, 66], [72, 18, 52], [108, 19, 28], [130, 15, -4], [139, 12, -16]],
  'draht>bahnhof': [[139, 12, -16], [130, 15, -4], [108, 19, 28], [72, 18, 52], [30, 15, 66], [-6, 12, 62], WEST],
};
const SPEED = 9, REST = 22;
/** Futterzeiten, wie beim Schwarm am Futtertisch */
const fed = (h: number): boolean => (h > 8.4 && h < 10.4) || (h > 14.6 && h < 16);
const asleep = (h: number): boolean => h < 5.8 || h > 21.4;

/** Glatte Kurve durch die Punkte, nach Länge abgetastet */
class Way {
  readonly len: number;
  private readonly p: V3[] = [];
  private readonly s: number[] = [0];
  constructor(pts: readonly V3[]) {
    const q = [pts[0]!, ...pts, pts.at(-1)!];
    for (let i = 1; i < pts.length; i++)
      for (let k = i === 1 ? 0 : 1; k <= 12; k++) {
        const t = k / 12, [a, b, c, d] = [q[i - 1]!, q[i]!, q[i + 1]!, q[i + 2]!];
        this.p.push([0, 1, 2].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t ** 3)) as unknown as V3);
      }
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1]! + Math.hypot(...[0, 1, 2].map((j) => this.p[i]![j]! - this.p[i - 1]![j]!)));
    this.len = this.s.at(-1)!;
  }
  at(d: number, o: [number, number, number]): void {
    let i = 1;
    while (i < this.s.length - 1 && this.s[i]! < d) i++;
    const u = Math.max(0, Math.min(1, (d - this.s[i - 1]!) / (this.s[i]! - this.s[i - 1]! || 1))), a = this.p[i - 1]!, b = this.p[i]!;
    for (let k = 0; k < 3; k++) o[k] = a[k]! + (b[k]! - a[k]!) * u;
  }
}
const ways = new Map(Object.entries(WAYS).map(([k, v]) => [k, new Way(v)]));
/** Fester Streuwert je Vogel, ohne Zufallsquelle */
const mix = (i: number, k: number): number => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** Sekunden nach dem Aufbruch: Fünf fliegen sofort auf, die meisten in der zweiten Welle, der Rest zögert. Der Verkehrte merkt es zuletzt. */
const DELAY = Array.from({ length: BIRDS }, (_, i) => (i === TWIST ? 7.4 : i % 4 === 0 ? mix(i, 1) * 0.7 : i % 4 === 3 ? 5.6 + mix(i, 1) * 1.6 : 2.5 + mix(i, 1) * 2.2));
const RISE = 3, ease = (t: number): number => t * t * (3 - 2 * t);
const cut = (t: number): number => Math.max(0, Math.min(1, t));

export class Flock {
  /** Wo sie sitzen oder zuletzt saßen, wohin es geht und seit welcher Weltzeit. Ohne `since` sitzen alle. */
  from: Roost = 'bahnhof';
  to: Roost = 'bahnhof';
  since: number | null = null;
  private readonly w: World;
  private gone = -1;
  private rest = 0;
  private hour = NaN;
  private a: [number, number, number] = [0, 0, 0];
  private b: [number, number, number] = [0, 0, 0];

  constructor(w: World) {
    this.w = w;
  }
  private get way(): Way {
    return ways.get(`${this.from}>${this.to}`)!;
  }
  /** So lange ist ein Vogel unterwegs */
  private get lasts(): number {
    return this.way.len / SPEED + 2.6;
  }
  private leave(to: Roost): void {
    this.to = to;
    this.since = this.w.time;
  }

  step(dt: number): void {
    const { w } = this, jump = Math.abs(((w.hour - this.hour + 36) % 24) - 12), gone = w.rail.departures;
    this.hour = w.hour;
    if (!(jump < 0.3)) {
      // Neue Welt, geladen oder an der Uhr gedreht: Sie sitzen, wo sie um diese Zeit sitzen.
      this.from = this.to = asleep(w.hour) ? 'draht' : 'bahnhof';
      this.since = null;
      this.gone = gone;
    }
    const left = gone !== this.gone, storm = w.weather.kind === 'sturm';
    this.gone = gone;
    if (this.since !== null) {
      if (w.time - this.since < Math.max(...DELAY) + this.lasts) return;
      this.from = this.to;
      this.since = null;
      this.rest = REST;
    }
    this.rest -= dt;
    if (storm) return;
    if (this.from === 'garten') {
      if (this.rest < 0) this.leave('bahnhof');
    } else if (this.from === 'draht') {
      if (!asleep(w.hour)) this.leave('bahnhof');
    } else if (asleep(w.hour)) this.leave('draht');
    // Ist der Strom weg, bleiben alle sitzen und schauen dem Zug nur nach.
    else if (left && w.power.level[2]! > 0.5) this.leave(fed(w.hour) ? 'garten' : 'bahnhof');
  }

  /** Lage des Vogels `i` in diesem Augenblick */
  at(i: number, o: Bird): Bird {
    const u = this.since === null ? -1 : (this.w.time - this.since - DELAY[i]!) / this.lasts;
    o.way = cut(u);
    o.flying = u > 0 && u < 1;
    o.over = i === TWIST && !o.flying;
    if (!o.flying) {
      const r = u >= 1 ? this.to : this.from, s = SEATS[r][i]!;
      o.x = s[0];
      o.y = s[1] - (o.over ? UNDER[r] : 0);
      o.z = s[2];
      o.heading = this.gaze(o, OUTWARD[r] + (mix(i, 2) - 0.5) * 0.5);
      return o;
    }
    this.along(i, u, this.a);
    this.along(i, Math.min(1, u + 0.12 / this.lasts), this.b);
    [o.x, o.y, o.z] = this.a;
    const dx = this.b[0] - o.x, dz = this.b[2] - o.z;
    o.heading = Math.hypot(dx, dz) < 1e-3 ? OUTWARD[this.to] : Math.atan2(dx, dz);
    return o;
  }
  /** Aus dem Sitz steil hinauf, in loser Wolke den Weg entlang und von oben auf den neuen Sitz */
  private along(i: number, u: number, o: [number, number, number]): void {
    const { way, lasts } = this, t = u * lasts, up = ease(cut(t / RISE)), down = ease(cut((lasts - t) / RISE)), n = this.w.time;
    way.at(u * way.len, o);
    o[0] += (mix(i, 3) - 0.5) * 6 + Math.sin(n * 1.3 + i) * 0.4;
    o[1] += (mix(i, 4) - 0.3) * 2.4 + Math.sin(n * 2.1 + i * 1.7) * 0.3;
    o[2] += (mix(i, 5) - 0.5) * 6 + Math.cos(n * 1.1 + i * 2.3) * 0.4;
    this.settle(this.from, i, up, o);
    this.settle(this.to, i, down, o);
  }
  /** `k` 0 im Sitz, 1 frei. Erst über den Sitz, dann zur Seite: So streift niemand Dach oder Schild. */
  private settle(r: Roost, i: number, k: number, o: [number, number, number]): void {
    if (k === 1) return;
    const s = SEATS[r][i]!, low = i === TWIST ? UNDER[r] : 0;
    const side = k ** 1.4, y = s[1] - low;
    o[0] = s[0] + (o[0] - s[0]) * side;
    o[1] = y + (o[1] - y) * k;
    o[2] = s[2] + (o[2] - s[2]) * side;
    // Wer darunter hängt, muss erst daran vorbei.
    const out = low && 0.5 * cut(k * 12) * (1 - k);
    o[0] += Math.sin(OUTWARD[r]) * out;
    o[2] += Math.cos(OUTWARD[r]) * out;
  }
  /** Fährt in der Nähe ein Zug, schauen alle ihm nach. */
  private gaze(o: Bird, home: number): number {
    if (this.from !== 'bahnhof') return home;
    let best = 34, to = home;
    for (const t of this.w.rail.trains) {
      if (t.v < 0.3) continue;
      const c = this.w.rail.carPose(t, t.cars.length - 1, this.car), d = Math.hypot(c.x - o.x, c.z - o.z);
      if (d < best) (best = d), (to = Math.atan2(c.x - o.x, c.z - o.z));
    }
    return to;
  }
  private readonly car = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
}
