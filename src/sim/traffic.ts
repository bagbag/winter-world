import { damp, makeRng } from '../core/math.ts';
import { pose, type Pose } from '../core/path.ts';
import { lanes, nodes, trafos, zebras, type Lane } from '../world/layout.ts';
import type { World } from './world.ts';

export type VehicleKind = 'pkw' | 'kombi' | 'lieferwagen' | 'räumer' | 'elektro';
export type Bay = { lane: Lane; s: number; lat: number };
export type Vehicle = {
  id: number; kind: VehicleKind; name: string; len: number; hue: number;
  lane: Lane; s: number; trail: Lane[]; route: Lane[]; v: number; vmax: number;
  lat: number; latGoal: number; parked: boolean; stopAt: { lane: Lane; s: number } | null;
  waited: number; note: string; home: Bay; script: Generator<number | void, void, void>; light: number; braking: boolean;
};

const laneOf = (edge: string, dir: 1 | -1) => lanes.find((l) => !l.conn && l.edge.id === edge && l.dir === dir)!;
export function nearestStop(x: number, z: number): { lane: Lane; s: number } {
  let best = { lane: lanes[0]!, s: 0 }, bd = Infinity;
  for (const l of lanes) {
    if (l.conn || l.edge.loop || l.path.len < 10) continue;
    const r = l.path.nearest(x, z);
    if (r.d < bd) {
      bd = r.d;
      best = { lane: l, s: Math.min(Math.max(r.s + 1.4, 5), l.path.len - 3) };
    }
  }
  return best;
}
const frontLane = laneOf('front', -1);
const bayAt = (x: number): Bay => ({ lane: frontLane, s: frontLane.path.nearest(x, 60.8).s, lat: 2.7 });
export const YARD: Bay[] = [bayAt(-10), bayAt(-16), bayAt(-22), bayAt(-28)];
const loopBay = (e: string, f: number): Bay => ({ lane: laneOf(e, 1), s: laneOf(e, 1).path.len * f, lat: -3 });
export const PARKING: Bay[] = [loopBay('wendeE', 0.5), loopBay('wendeE', 0.68), loopBay('wendeE', 0.86), loopBay('wendeW', 0.48), loopBay('wendeW', 0.66), loopBay('wendeW', 0.84)];

/** Haltelinie vor der Kreuzung, und so weit muss das Heck dahinter heraus sein */
const LINE = 1.7, TAIL = 1.1;
/** Halt vor dem Bahnübergang, und so weit muss das Heck dahinter heraus sein */
const STOP = 3.2, CLEAR = 2.2;
type Gate = Lane['crossings'][number];
/** Zwischen Kreuzung und Übergang passt kein ganzes Auto: Dann nimmt man beide gemeinsam oder keinen. */
const joinsStart = (c: Vehicle, x: Gate): boolean => x.s - STOP - c.len < TAIL;
const joinsEnd = (c: Vehicle, l: Lane, x: Gate): boolean => l.path.len - LINE < x.s + CLEAR + c.len;

export class Traffic {
  readonly w: World;
  cars: Vehicle[] = [];
  locks: Record<string, { car: number; zebras: number[] }> = Object.fromEntries(Object.keys(nodes).map((n) => [n, { car: -1, zebras: [] }]));
  zebraPeds = new Int16Array(zebras.length);
  zebraCarWait = new Float32Array(zebras.length);
  /** Schneehöhe je Fahrspur, 0…1 */
  snow = new Float32Array(lanes.length);
  private rng = makeRng(77);

  constructor(w: World) {
    this.w = w;
    const mk = (kind: VehicleKind, name: string, home: Bay, len: number, vmax: number, hue: number, script: (c: Vehicle) => Generator<number | void, void, void>) => {
      const c: Vehicle = {
        id: this.cars.length, kind, name, len, hue, lane: home.lane, s: home.s, trail: [], route: [], v: 0, vmax,
        lat: home.lat, latGoal: home.lat, parked: true, stopAt: null, waited: 0, note: 'parkt', home, light: 0, braking: false,
        script: null as unknown as Generator<number | void, void, void>,
      };
      c.script = script(c);
      this.cars.push(c);
    };
    mk('lieferwagen', 'Paketbotin Ilse', YARD[0]!, 3.4, 4.6, 0.02, (c) => this.w.parcels.van(c));
    mk('lieferwagen', 'Paketbote Kuno', YARD[1]!, 3.4, 4.6, 0.36, (c) => this.w.parcels.van(c));
    mk('räumer', 'Winterdienst „Flocke“', YARD[2]!, 3.6, 3.4, 0.1, (c) => this.plow(c));
    mk('elektro', 'Elektrikerin Volta', YARD[3]!, 3.2, 6.6, 0.58, (c) => this.w.power.electrician(c));
    ['Familie Winkler', 'Oma Trudes Flitzer', 'Der Skilehrer', 'Förster Tann', 'Tante Hedwig', 'Das junge Paar'].forEach((n, i) =>
      mk(i % 3 === 2 ? 'kombi' : 'pkw', n, PARKING[i]!, i % 3 === 2 ? 3.1 : 2.7, [4.4, 3, 4.8, 4, 3.6, 4.4][i]!, [0.55, 0.95, 0.08, 0.3, 0.13, 0.6][i]!, (c) => (n === 'Förster Tann' ? this.duty(c) : this.leisure(c))),
    );
  }

  /** Der Wagen des Försters fährt nur, wenn Tann eingestiegen ist (`called`), und bringt ihn zurück. */
  readonly forest = { car: null as unknown as Vehicle, called: false, out: false };
  private *duty(c: Vehicle): Generator<number | void, void, void> {
    const f = this.forest;
    f.car = c;
    for (;;) {
      c.note = 'parkt am Forsthaus';
      while (!f.called) yield;
      f.called = false;
      f.out = true;
      c.note = 'sieht unterwegs nach dem Rechten';
      for (const l of [laneOf('west', 1), laneOf('see', 1)]) yield* this.driveTo(c, l, l.path.len * 0.5, null, false);
      c.note = 'fährt heim zum Forsthaus';
      yield* this.park(c, c.home);
      f.out = false;
    }
  }

  private *leisure(c: Vehicle): Generator<number | void, void, void> {
    yield* this.w.wait(this.rng.range(1, 40) + c.id * 5);
    for (;;) {
      while (this.w.hour > 22.2 || this.w.hour < 6.2 + (c.id % 4) * 0.5) yield* this.w.wait(3);
      const tours = 1 + this.rng.int(3);
      for (let i = 0; i < tours; i++) {
        const l = this.rng.pick(lanes.filter((q) => !q.conn && !q.edge.loop && q.path.len > 16));
        c.note = 'fährt eine Runde und schaut Lichter an';
        yield* this.driveTo(c, l, l.path.len * 0.5, null, false);
      }
      c.note = 'fährt zum Parkplatz';
      yield* this.park(c, c.home);
      c.note = 'parkt';
      yield* this.w.wait(this.rng.range(15, 50));
    }
  }

  private *plow(c: Vehicle): Generator<number | void, void, void> {
    for (;;) {
      c.note = 'steht bereit, falls es schneit';
      while (this.roadSnow() < 0.3) yield* this.w.wait(1);
      this.w.chronicle.log('winterdienst', 'Winterdienst „Flocke“ rückt aus. Die Straßen verschwinden schneller, als man „Streusalz“ sagen kann.', 3);
      c.note = 'räumt die Straßen';
      const todo = new Set(lanes.filter((l) => !l.conn && this.snow[l.id]! > 0.12));
      let guard = 0;
      while (todo.size && guard++ < 90) {
        const dist = this.distances(c.lane);
        const next = [...todo].sort((a, b) => dist.get(a)! - dist.get(b)!)[0]!;
        yield* this.driveTo(c, next, next.path.len - 1.7, null, false);
        for (const l of [...todo]) if (this.snow[l.id]! < 0.12) todo.delete(l);
        todo.delete(next);
      }
      c.note = 'fährt zurück zum Bauhof';
      yield* this.park(c, c.home);
      yield* this.w.wait(8);
    }
  }

  roadSnow(): number {
    let s = 0, n = 0;
    for (const l of lanes)
      if (!l.conn) {
        s += this.snow[l.id]! * l.path.len;
        n += l.path.len;
      }
    return s / n;
  }

  private distances(from: Lane): Map<Lane, number> {
    const dist = new Map<Lane, number>([[from, 0]]);
    const open = [from];
    while (open.length) {
      open.sort((a, b) => dist.get(b)! - dist.get(a)!);
      const l = open.pop()!;
      for (const n of l.next) {
        const d = dist.get(l)! + n.path.len;
        if (d < (dist.get(n) ?? Infinity)) {
          dist.set(n, d);
          open.push(n);
        }
      }
    }
    return dist;
  }

  private plan(from: Lane, s: number, to: Lane, ts: number): Lane[] {
    if (from === to && ts > s + 1) return [];
    const prev = new Map<Lane, Lane>();
    const dist = new Map<Lane, number>();
    const open: Lane[] = [];
    for (const n of from.next) {
      dist.set(n, n.path.len);
      open.push(n);
    }
    while (open.length) {
      open.sort((a, b) => dist.get(b)! - dist.get(a)!);
      const l = open.pop()!;
      if (l === to) break;
      for (const n of l.next) {
        const d = dist.get(l)! + n.path.len;
        if (d < (dist.get(n) ?? Infinity)) {
          dist.set(n, d);
          prev.set(n, l);
          open.push(n);
        }
      }
    }
    const out: Lane[] = [];
    for (let l: Lane | undefined = to; l; l = prev.get(l)) out.unshift(l);
    return out;
  }

  /** Niemand hält auf einem Bahnübergang: davor, sonst dahinter. */
  private beside(c: Vehicle, l: Lane, s: number): number {
    for (const x of l.crossings) if (s > x.s - STOP && s - c.len < x.s + CLEAR) return joinsStart(c, x) ? x.s + CLEAR + c.len : x.s - STOP;
    return s;
  }

  *driveTo(c: Vehicle, lane: Lane, s: number, lat: number | null = null, stop = true): Generator<number | void, void, void> {
    if (c.parked) {
      // Ausparken nur in eine freie Lücke
      while (this.cars.some((o) => o !== c && !o.parked && o.lane === c.lane && o.s > c.s - c.len - 11 && o.s - o.len < c.s + 5) || this.cars.some((o) => o !== c && !o.parked && o.route[0] === c.lane && c.s < 14)) yield;
      c.parked = false;
      c.latGoal = 0;
    }
    if (lat === null) s = this.beside(c, lane, s);
    c.route = this.plan(c.lane, c.s, lane, s);
    c.stopAt = { lane, s };
    if (stop)
      while (!(c.lane === lane && Math.abs(c.s - s) < 0.15 && c.route.length === 0)) {
        if (lat !== null && c.lane === lane && !c.route.length && s - c.s < 1.6 && s > c.s) c.latGoal = lat;
        yield;
      }
    else while (!(c.lane === lane && c.s > s - 4 && c.route.length === 0)) yield;
    if (!stop) c.stopAt = null;
    if (lat !== null) {
      c.latGoal = lat;
      while (Math.abs(c.lat - lat) > 0.05) yield;
      c.parked = true;
    }
  }
  *park(c: Vehicle, b: Bay): Generator<number | void, void, void> {
    yield* this.driveTo(c, b.lane, b.s, b.lat);
  }

  onCrossing(i: number): boolean {
    return this.cars.some((c) => {
      for (const l of [c.lane, c.route[0], c.route[1]]) if (l?.crossings.some((x) => x.i === i && this.committed(c, l, x))) return true;
      for (const [l, s] of this.spans(c)) for (const x of l.crossings) if (x.i === i && s > x.s - 2.9 && s - c.len < x.s + 2.2) return true;
      return false;
    });
  }
  /** Aktuelle Spur und die Spuren, auf denen das Heck noch steht (s relativ zu dieser Spur). */
  private spans(c: Vehicle): [Lane, number][] {
    const out: [Lane, number][] = [[c.lane, c.s]];
    let s = c.s;
    for (const l of c.trail) {
      if (s - c.len > 0) break;
      s += l.path.len;
      out.push([l, s]);
    }
    return out;
  }

  /** Hat die Kreuzung samt dem Übergang gleich dahinter und fährt durch, auch wenn die Schranke jetzt schließen will. */
  private committed(c: Vehicle, l: Lane, x: Gate): boolean {
    return joinsStart(c, x) && this.locks[l.from]!.car === c.id;
  }
  private shut(x: Gate): boolean {
    const g = this.w.rail.crossings[x.i]!;
    return g.closed || g.bar > 0.15;
  }
  /** Übergänge vor und hinter der nächsten Kreuzung, die nur zusammen mit ihr zu haben sind, sind offen. */
  private gatesOpen(c: Vehicle, out: Lane): boolean {
    return !c.lane.crossings.some((x) => c.s <= x.s - 2.9 && joinsEnd(c, c.lane, x) && this.shut(x)) && !out.crossings.some((x) => joinsStart(c, x) && this.shut(x));
  }

  private free(c: Vehicle, conn: Lane): boolean {
    const lock = this.locks[c.lane.to]!;
    if (lock.car >= 0 && lock.car !== c.id) return false;
    const out = conn.next[0]!;
    if (!this.gatesOpen(c, out)) return false;
    for (const z of [c.lane.zebraEnd, out.zebraStart]) if (z >= 0 && this.zebraPeds[z]! > 0) return false;
    // Hinter der Kreuzung muss das ganze Auto Platz finden, und liegt dort gleich ein Übergang, auch hinter diesem.
    let room = c.len + 3;
    for (const x of out.crossings) if (joinsStart(c, x)) room = x.s + c.len + 3.4;
    for (const o of this.cars) if (o !== c && !o.parked) for (const [l, s] of this.spans(o)) if (l === out && s - o.len < room) return false;
    return true;
  }

  step(dt: number): void {
    const fall = this.w.weather.snowfall;
    for (const l of lanes) this.snow[l.id] = Math.min(1, Math.max(0, this.snow[l.id]! + (fall * 0.02 - (fall < 0.05 ? 0.0012 : 0)) * dt));
    this.zebraCarWait.fill(0);
    for (const c of this.cars) {
      c.script.next();
      this.move(c, dt);
    }
  }

  private move(c: Vehicle, dt: number): void {
    c.lat = damp(c.lat, c.latGoal, 1.5, dt);
    if (Math.abs(c.lat - c.latGoal) < 0.04) c.lat = c.latGoal;
    c.light = damp(c.light, c.parked ? 0 : 1, 3, dt);
    if (c.parked) {
      c.v = 0;
      return;
    }
    let limit = Infinity;
    // Schließt die Schranke, bevor er losgefahren ist, gibt er die Kreuzung zurück.
    if (!c.lane.conn && c.route.length) {
      const lock = this.locks[c.lane.to]!, toLine = c.lane.path.len - LINE - c.s;
      if (lock.car === c.id && toLine > (c.v * c.v) / 10 && !this.gatesOpen(c, c.route[0]!.next[0]!)) lock.car = -1;
    }
    // Ziel
    if (c.stopAt && c.route.length === 0 && c.stopAt.lane === c.lane) limit = Math.min(limit, c.stopAt.s - c.s);
    else if (!c.stopAt && c.route.length === 0) limit = Math.min(limit, c.lane.path.len - 1.8 - c.s);

    // Vordermann und Übergänge entlang der geplanten Spuren
    let base = -c.s;
    const list = [c.lane, ...c.route];
    let lead = Infinity;
    for (let i = 0; i < list.length && base < 26; i++) {
      const l = list[i]!;
      for (const o of this.cars) {
        if (o === c || o.parked) continue;
        for (const [ol, os] of this.spans(o)) if (ol === l && (i > 0 || os > c.s)) lead = Math.min(lead, base + os - o.len);
      }
      for (const x of l.crossings) {
        const d = base + x.s - STOP;
        if (i === 0 && c.s > x.s - 2.9) continue;
        // Vor einer Kreuzung ohne Zwischenraum erst über das Gleis, wenn sie ihm gehört.
        const alone = joinsEnd(c, l, x) && i + 1 < list.length && this.locks[l.to]!.car !== c.id;
        if (alone || (this.shut(x) && !this.committed(c, l, x)) || lead < base + x.s + c.len + 3.4) limit = Math.min(limit, d);
      }
      base += l.path.len;
    }
    limit = Math.min(limit, lead - 1.5);

    // Kreuzung reservieren
    if (!c.lane.conn && c.route.length) {
      const lock = this.locks[c.lane.to]!;
      const toLine = c.lane.path.len - LINE - c.s;
      if (lock.car !== c.id && toLine < 9) {
        if (toLine > -0.6 && this.free(c, c.route[0]!) && lead > toLine) {
          lock.car = c.id;
          lock.zebras = [c.lane.zebraEnd, c.route[0]!.next[0]!.zebraStart];
        } else {
          limit = Math.min(limit, toLine);
          if (toLine < 2 && c.lane.zebraEnd >= 0) {
            c.waited += dt;
            if (c.waited > 5) {
              this.zebraCarWait[c.lane.zebraEnd] = 1;
              const z = c.route[0]!.next[0]!.zebraStart;
              if (z >= 0) this.zebraCarWait[z] = 1;
            }
          }
        }
      }
    }
    if (Math.abs(c.lat) > 1.2 && c.latGoal === 0) limit = Math.min(limit, 0.012);
    const curve = c.lane.conn || c.lane.edge.loop ? 0.62 : 1;
    const slip = 1 - 0.4 * (c.kind === 'räumer' ? 0 : this.snow[c.lane.id]!);
    const vmax = c.vmax * curve * slip;
    const target = Math.min(vmax, Math.sqrt(2 * 2.6 * Math.max(0, limit)));
    c.braking = target < c.v - 0.02 || c.v < 0.05;
    c.v = target < c.v ? Math.max(target, c.v - 7 * dt) : Math.min(target, c.v + 1.9 * dt);
    c.s += Math.min(c.v * dt, Math.max(0, limit));
    if (c.kind === 'räumer' && !c.lane.conn) this.snow[c.lane.id] = Math.max(0.04, this.snow[c.lane.id]! - (c.v * dt * 1.15) / c.lane.path.len);

    while (c.s > c.lane.path.len && c.route.length) {
      c.s -= c.lane.path.len;
      c.trail.unshift(c.lane);
      c.trail.length = Math.min(c.trail.length, 3);
      c.lane = c.route.shift()!;
      c.waited = 0;
    }
    if (!c.lane.conn && c.s - c.len > TAIL) {
      const lock = this.locks[c.lane.from]!;
      if (lock.car === c.id && c.trail[0]?.conn && !(c.lane.to === c.lane.from && c.s > c.lane.path.len - 10)) lock.car = -1;
    }
  }

  private point(c: Vehicle, back: number, out: Pose): Pose {
    let s = c.s - back, l = c.lane;
    for (const t of c.trail) {
      if (s >= 0) break;
      l = t;
      s += t.path.len;
    }
    return l.path.at(Math.max(0, s), out, c.lat);
  }
  private a = pose();
  private b = pose();
  pose(c: Vehicle, out: Pose): Pose {
    const f = this.point(c, c.len * 0.18, this.a), r = this.point(c, c.len * 0.82, this.b);
    out.x = (f.x + r.x) / 2;
    out.z = (f.z + r.z) / 2;
    out.y = 0;
    const l = Math.hypot(f.x - r.x, f.z - r.z) || 1;
    // Beim seitlichen Einparken leicht einlenken
    const yaw = c.parked ? 0 : Math.max(-0.35, Math.min(0.35, (c.latGoal - c.lat) * 0.22));
    const dx = (f.x - r.x) / l, dz = (f.z - r.z) / l;
    out.dx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    out.dz = dz * Math.cos(yaw) + dx * Math.sin(yaw);
    return out;
  }
}
export const trafoStops = trafos.map((t) => nearestStop(t.x, t.z));
