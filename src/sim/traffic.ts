import { damp, makeRng } from '../core/math.ts';
import { Path, meets, pose, type Pose, type XZ } from '../core/path.ts';
import { heightAt, lanes, trafos, walk, zebras, type Lane, type WalkLink } from '../world/layout.ts';
import { LANE_OFF } from '../world/town.ts';
import { autoHält, gang, steckt, wartetInDerBucht } from './katzengang.ts';
import type { World } from './world.ts';

export type VehicleKind = 'pkw' | 'kombi' | 'lieferwagen' | 'räumer' | 'elektro' | 'bus' | 'traktor';
/** `behind`: Spuren, auf denen das Heck steht, wenn die Bucht dicht hinter einer Kreuzung liegt */
export type Bay = { lane: Lane; s: number; lat: number; behind?: Lane[] };
/** Haltestelle des Postbusses. `wait`: Hier steht, wer einsteigen will oder ausgestiegen ist. */
export type BusStop = { readonly name: string; readonly lane: Lane; readonly s: number; readonly wait: XZ };
/** Linienfahrt: nächste oder gerade bediente Haltestelle, `timer` Sekunden seit dem Halt, −1 unterwegs */
export type Tour = { stop: BusStop; timer: number; /** Drinnen hat jemand den Halteknopf gedrückt. Mit der nächsten Haltestelle ist es vergessen. */ ruf?: boolean };
export type Vehicle = {
  id: number; kind: VehicleKind; name: string;
  /** Ganze Länge samt Anhänger, und die des vorderen Wagens */
  len: number; body: number; hue: number;
  lane: Lane; s: number; trail: Lane[]; /** Antwort von `spans` */ belegt: { trail: Lane[] | null; spuren: readonly (readonly [Lane, number])[] }; route: Lane[]; v: number; vmax: number;
  lat: number; latGoal: number; parked: boolean; stopAt: { lane: Lane; s: number } | null;
  waited: number; note: string; home: Bay; script: Generator<number | void, void, void>; light: number; braking: boolean;
  /** Räumt oder streut */
  work: boolean;
  /** Wer das Fahrzeug fährt, soll einsteigen; falsch erst wieder, wenn es zurück in der Bucht steht */
  called: boolean;
  /** Ladung 0…1 */
  fill: number; tour: Tour | null;
};

const laneOf = (edge: string, dir: 1 | -1) => lanes.find((l) => !l.conn && l.edge.id === edge && l.dir === dir)!;
export function nearestStop(x: number, z: number): { lane: Lane; s: number } {
  let best = { lane: lanes[0]!, s: 0 }, bd = Infinity;
  for (const l of lanes) {
    if (l.conn || l.land || l.edge.loop || l.path.len < 10) continue;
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
/** Bucht außen an einer Schleife, `f` 0…1 auf ihrem letzten Stück */
const loopBay = (e: string, f: number): Bay => {
  const [a, b] = lanes.filter((l) => !l.conn && l.edge.id === e), lane = b ?? a!;
  return { lane, s: lane.path.len * f, lat: -3, behind: b ? [a!.next.find((c) => c.next[0] === b)!, a!] : [] };
};
/** Die Mündung der Landstraße bleibt frei. */
export const PARKING: Bay[] = [...[0.13, 0.43, 0.75].map((f) => loopBay('wendeE', f)), ...[0.3, 0.64, 0.86].map((f) => loopBay('wendeW', f))];
/** Buchten an den Kehren draußen */
export const FEST = [0.42, 0.62, 0.82].map((f) => loopBay('land/kehre-südost', f));
export const SCHAF = [0.45, 0.8].map((f) => loopBay('land/kehre-südwest', f));

/** Haltelinie vor der Kreuzung, und so weit muss das Heck dahinter heraus sein */
const LINE = 1.7, TAIL = 1.1;
/** Halt vor dem Bahnübergang, und so weit muss das Heck dahinter heraus sein */
const STOP = 3.2, CLEAR = 2.2;
type Gate = Lane['crossings'][number];
/** Zwischen Kreuzung und Übergang passt kein ganzes Auto: Dann nimmt man beide gemeinsam oder keinen. */
const joinsStart = (c: Vehicle, x: Gate): boolean => x.s - STOP - c.len < TAIL;
const joinsEnd = (c: Vehicle, l: Lane, x: Gate): boolean => l.path.len - LINE < x.s + CLEAR + c.len;
/** Passt zwischen zwei Übergänge kein ganzes Auto, nimmt man auch sie nur gemeinsam. Der erste und der letzte, die mit `x` zusammenhängen. */
function linked(c: Vehicle, l: Lane, x: Gate, dir: 1 | -1): Gate {
  const { crossings } = l;
  let i = crossings.indexOf(x);
  while (crossings[i + dir] && Math.abs(crossings[i + dir]!.s - crossings[i]!.s) < STOP + CLEAR + c.len) i += dir;
  return crossings[i]!;
}

/* ------------------------------------------------------------------ Über Land */
const road = (id: string, dir: 1 | -1): Lane => laneOf(`land/${id}`, dir);
/** Haltestellen im Uhrzeigersinn von Vorläufig aus, je Richtung auf der eigenen Straßenseite */
/** Bucht vor dem Räumhof, von Osten hinein und nach Westen heraus */
const RÄUMHOF: Bay = { lane: road('nord', -1), s: road('nord', -1).path.nearest(-10.5, -106.8).s, lat: 4.2 - LANE_OFF };
const STOPS = ([['Markt', 'ringNW', 1, -24.5, -8], ['Kragenknopf', 'land/wald', 1, -142, -4], ['Eselsohr', 'land/nordwest', 1, -193, -88], ['Rasthaus', 'land/nord', 1, -24, -106], ['Oberputz', 'land/nord', 1, 60, -114], ['Glutwinkel', 'land/nordost', 1, 267, -72], ['Klemmenau', 'land/nordost', 1, 267.5, -22], ['Vorläufig', 'land/südost', 1, 250.5, 104]] as const);
const stopsFor = (turn: 1 | -1): BusStop[] => STOPS.map(([name, edge, dir, x, z]) => {
  // Nach Vorläufig führt von beiden Seiten dieselbe Spur.
  const lane = laneOf(edge, name === 'Vorläufig' ? 1 : ((dir * turn) as 1 | -1)), s = lane.path.nearest(x, z).s, o = lane.path.at(s - 2, pose(), 2.6);
  return { name, lane, s, wait: [o.x, o.z] };
});
/** Zwei Busse fahren die Runde, einer rechtsherum und einer linksherum. */
export const busStops: Readonly<Record<'rechts' | 'links', readonly BusStop[]>> = { rechts: stopsFor(1), links: stopsFor(-1).reverse().map((_, i, l) => l[(i + 1) % l.length]!) };
/** Sekunden an der Haltestelle */
export const BUS_DWELL = 11;
/** So lange wartet er höchstens auf einen Anschluss */
const BUS_REST = 70;
/** Jeder Winterdienst räumt seine Spuren. */
const LAND_LANES = lanes.filter((l) => l.land && !l.conn), TOWN_LANES = lanes.filter((l) => !l.land && !l.conn);

/** Fußwege über eine Landstraße: Hier lassen Autos jeden hinüber. */
export const landPaths: Map<Lane, { s: number; x: number; z: number }[]> = new Map();
/** Dieselben Stellen, vom Fußweg aus gesehen: Mitte der Fahrbahn und alle Spuren, die er quert */
export type Querung = { x: number; z: number; readonly spuren: { readonly l: Lane; readonly s: number; readonly x: number; readonly z: number }[] };
export const querungen: Map<WalkLink, Querung[]> = new Map();
{
  // Auch die Bögen, mit denen Wagen aus einer Kreuzung auf die Landstraße einbiegen
  const seen = lanes.filter((l) => l.land).map((l) => ({ l, x0: Math.min(...l.path.xs), x1: Math.max(...l.path.xs), z0: Math.min(...l.path.zs), z1: Math.max(...l.path.zs) }));
  for (const n of walk) for (const k of n.links) for (let i = 1; i < k.pts.length; i++) {
    const a = k.pts[i - 1]!, b = k.pts[i]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.01) continue;
    for (const { l, x0, x1, z0, z1 } of seen) {
      if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < z0 || Math.min(a[1], b[1]) > z1) continue;
      for (const { sb, x, z } of meets(new Path([a, b], false, len), l.path)) {
        if (k.to > n.id) landPaths.set(l, [...(landPaths.get(l) ?? []), { s: sb, x, z }]);
        const list = querungen.get(k) ?? [], q = list.find((o) => o.spuren[0]!.l.edge === l.edge && Math.hypot(o.x - x, o.z - z) < 5);
        if (q) {
          q.spuren.push({ l, s: sb, x, z });
          q.x = q.spuren.reduce((m, o) => m + o.x, 0) / q.spuren.length;
          q.z = q.spuren.reduce((m, o) => m + o.z, 0) / q.spuren.length;
        } else list.push({ x, z, spuren: [{ l, s: sb, x, z }] });
        querungen.set(k, list);
      }
    }
  }
}
/** So weit vor dem Fußweg hält man. */
const COURTESY = 2.4;
/** Ist die Schnauze dem Fußweg näher als `COURTESY` minus das, hält der Wagen nicht mehr, sondern fährt durch. */
const DRIN = 0.6;

export class Traffic {
  readonly w: World;
  cars: Vehicle[] = [];
  locks: Record<string, { car: number; zebras: number[] }> = Object.fromEntries(lanes.flatMap((l) => [l.from, l.to]).map((n) => [n, { car: -1, zebras: [] }]));
  zebraPeds = new Int16Array(zebras.length);
  zebraCarWait = new Float32Array(zebras.length);
  /** Schneehöhe je Fahrspur, 0…1 */
  snow = new Float32Array(lanes.length);
  private rng = makeRng(77);
  /** Übergänge, auf denen gerade ein Auto steht oder auf die eines nicht mehr verzichten kann; Reihenfolge wie `World.gates` */
  private readonly held = new Set<number>();

  constructor(w: World) {
    this.w = w;
    const mk = (kind: VehicleKind, name: string, home: Bay, len: number, vmax: number, hue: number, script: (c: Vehicle) => Generator<number | void, void, void>) => {
      const c: Vehicle = {
        id: this.cars.length, kind, name, len, body: len, hue, lane: home.lane, s: home.s, trail: [...(home.behind ?? [])], belegt: { trail: null, spuren: [] }, route: [], v: 0, vmax,
        lat: home.lat, latGoal: home.lat, parked: true, stopAt: null, waited: 0, note: 'parkt', home, light: 0, braking: false, work: false, called: false, fill: 1, tour: null,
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
      mk(i % 3 === 2 ? 'kombi' : 'pkw', n, PARKING[i]!, i % 3 === 2 ? 3.1 : 2.7, [4.4, 3, 4.8, 4, 3.6, 4.4][i]!, [0.55, 0.95, 0.08, 0.3, 0.13, 0.6][i]!, (c) => (n === 'Förster Tann' ? this.duty(c) : this.leisure(c, i === 0 || i === 5))),
    );
    // Über Land. Sie sind beim Start schon unterwegs, sonst wären die Straßen minutenlang leer.
    mk('räumer', 'Winterdienst „Lawine“', RÄUMHOF, 3.6, 3.6, 0.6, (c) => this.plow(c, true));
    mk('traktor', 'Bäuerin Distel', SCHAF[0]!, 6, 3.2, 0.3, (c) => this.farmer(c));
    mk('bus', 'Postbus „Rechtsherum“', FEST[0]!, 5.2, 5.2, 0.14, (c) => this.round(c, busStops.rechts, 2, 'Rosa macht Pause mit der Thermoskanne'));
    mk('bus', 'Postbus „Linksherum“', FEST[2]!, 5.2, 5.2, 0, (c) => this.round(c, busStops.links, 2, 'Linus macht Pause und schläft auf dem Lenkrad ein'));
    const [tractor, right, left] = this.cars.slice(-3) as [Vehicle, Vehicle, Vehicle];
    tractor.body = 2.7;
    this.enter(tractor, road('waldrand', -1), 20);
    this.enter(right, busStops.rechts[2]!.lane, busStops.rechts[2]!.s - 30);
    this.enter(left, busStops.links[2]!.lane, busStops.links[2]!.s - 40);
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

  /** Setzt ein Fahrzeug mitten auf die Strecke, nur beim Aufbau der Welt. */
  private enter(c: Vehicle, lane: Lane, s: number): void {
    Object.assign(c, { lane, s, trail: [], parked: false, lat: 0, latGoal: 0, light: 1 });
  }

  /** Eine Runde über alle Haltestellen, danach Pause an der Festplatzkehre. `first`: nächste Haltestelle beim Start */
  private *round(c: Vehicle, stops: readonly BusStop[], first: number, rest: string): Generator<number | void, void, void> {
    for (let i = first; ; i = 0) {
      for (const stop of stops.slice(i)) {
        c.tour = { stop, timer: -1 };
        c.note = `nächster Halt: ${stop.name}`;
        yield* this.driveTo(c, stop.lane, stop.s);
        c.tour.timer = 0;
        c.note = `steht an der Haltestelle ${stop.name}`;
        for (const t0 = this.w.time; this.w.time < t0 + BUS_DWELL || (this.w.time < t0 + BUS_REST && this.connects(stop)); ) {
          yield;
          c.tour.timer = this.w.time - t0;
        }
        c.tour.timer = -1;
      }
      c.tour = null;
      c.note = 'fährt in die Pause';
      yield* this.park(c, c.home);
      c.note = rest;
      yield* this.w.wait(24);
    }
  }

  /** Vor den Schranken am Winterwald wartet der Bus auf den Anschluss: Er fährt erst los, wenn der Zug kommt, und steht dann vor der Schranke. */
  private connects({ lane, s }: BusStop): boolean {
    const gate = lane.crossings.find((x) => x.s > s && x.i < this.w.rail.crossings.length);
    return !!gate && gate.s - s < 40 && !this.shut(gate);
  }

  /** Wolle nach Vorläufig, Bretter zurück. Abends bleibt der Traktor stehen. */
  private *farmer(c: Vehicle): Generator<number | void, void, void> {
    for (;;) {
      c.fill = 1;
      c.note = 'bringt Wolle nach Vorläufig. Dort zieht es noch durch die Wände';
      yield* this.park(c, FEST[1]!);
      c.note = 'lädt die Wolle ab und bleibt auf einen Tee';
      for (const t0 = this.w.time; this.w.time < t0 + 20; ) {
        yield;
        c.fill = Math.max(0, 1 - (this.w.time - t0) / 16);
      }
      c.note = 'fährt leer heim und singt laut';
      yield* this.park(c, c.home);
      c.note = 'steht bei den Schafen und kühlt ab';
      yield* this.w.wait(20);
      while (this.w.hour > 20 || this.w.hour < 5) yield* this.w.wait(2);
      c.note = 'lädt Wolle auf';
      for (const t0 = this.w.time; this.w.time < t0 + 16; ) {
        yield;
        c.fill = Math.min(1, (this.w.time - t0) / 14);
      }
    }
  }

  private *leisure(c: Vehicle, far: boolean): Generator<number | void, void, void> {
    yield* this.w.wait(this.rng.range(1, 40) + c.id * 5);
    for (;;) {
      while (this.w.hour > 22.2 || this.w.hour < 6.2 + (c.id % 4) * 0.5) yield* this.w.wait(3);
      // Jeden zweiten Tag geht es einmal ganz herum. Hinter dem Pflug oder dem Traktor dauert das.
      if (far && this.w.hour < 14 && (this.w.day + c.id) % 2) {
        c.note = 'macht einen Ausflug über Land';
        const l = road('nord', c.home.lane.edge.id === 'wendeE' ? -1 : 1);
        yield* this.driveTo(c, l, l.path.len * 0.5, null, false);
        c.note = 'fährt den langen Weg nach Hause';
        yield* this.driveTo(c, laneOf('land/' + (l.dir > 0 ? 'ost' : 'wald'), -1), 60, null, false);
      }
      const tours = 1 + this.rng.int(3);
      for (let i = 0; i < tours; i++) {
        const l = this.rng.pick(TOWN_LANES.filter((q) => !q.edge.loop && q.path.len > 16));
        c.note = 'fährt eine Runde und schaut Lichter an';
        yield* this.driveTo(c, l, l.path.len * 0.5, null, false);
      }
      c.note = 'fährt zum Parkplatz';
      yield* this.park(c, c.home);
      c.note = 'parkt';
      yield* this.w.wait(this.rng.range(15, 50));
    }
  }

  private *plow(c: Vehicle, land = false): Generator<number | void, void, void> {
    const own = land ? LAND_LANES : TOWN_LANES;
    for (;;) {
      c.note = 'steht bereit, falls es schneit';
      // Über Land geht es nur bei Tag los: Nachts schläft Schipper.
      while (this.roadSnow(own) < 0.3 || (land && (this.w.hour < 4.7 || this.w.hour > 20.5))) yield* this.w.wait(1);
      if (land) {
        c.called = true;
        c.note = 'wartet auf Schipper, dann geht es los';
        yield* this.w.wait(16);
      }
      this.w.chronicle.log('winterdienst', land ? 'Winterdienst „Lawine“ räumt die Landstraßen. Dahinter wird es lang und gemütlich.' : 'Winterdienst „Flocke“ rückt aus. Die Straßen verschwinden schneller, als man „Streusalz“ sagen kann.', land ? 2 : 3);
      c.note = land ? 'räumt die Landstraßen' : 'räumt die Straßen';
      c.work = true;
      c.fill = 0.55;
      const todo = new Set(own.filter((l) => this.snow[l.id]! > 0.12));
      let guard = 0;
      while (todo.size && guard++ < 90) {
        const dist = this.distances(c.lane);
        const next = [...todo].sort((a, b) => dist.get(a)! - dist.get(b)!)[0]!;
        yield* this.driveTo(c, next, next.path.len - 1.7, null, false);
        for (const l of [...todo]) if (this.snow[l.id]! < 0.12) todo.delete(l);
        todo.delete(next);
      }
      c.work = false;
      c.note = land ? 'fährt zurück zum Räumhof' : 'fährt zurück zum Bauhof';
      yield* this.park(c, c.home);
      c.called = false;
      c.fill = 1;
      yield* this.w.wait(8);
    }
  }

  /** Schnee auf den Straßen im Mittel, ohne Angabe auf denen der Stadt */
  roadSnow(on: readonly Lane[] = TOWN_LANES): number {
    let s = 0, n = 0;
    for (const l of on) {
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
      while (wartetInDerBucht(this.w, c.lane) || this.cars.some((o) => o !== c && !o.parked && this.passing(o, c))) yield;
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
      // Dicht hinter einer Kreuzung steht das Heck noch darin. In der Bucht stört es niemanden mehr.
      for (const lock of Object.values(this.locks)) if (lock.car === c.id) lock.car = -1;
    }
  }
  /** `o` fährt gerade an der Bucht von `c` vorbei oder kommt gleich dort an. */
  private passing(o: Vehicle, c: Vehicle): boolean {
    if (this.spans(o).some(([l, s]) => l === c.lane && s > c.s - c.len - 11 && s - o.len < c.s + 5)) return true;
    let way = -o.s;
    for (const l of [o.lane, ...o.route]) {
      if (l === c.lane && way + c.s > 0) return way + c.s < 16 + c.len;
      if ((way += l.path.len) > 24) break;
    }
    return false;
  }
  /**
   * Steht oder kommt jemand in eine Bucht hinter `b`? Ein Anhänger schert beim Einbiegen über sie hinweg.
   * Wer auf der Zufahrt noch hinter dem Gespann fährt, zählt nicht: Er kommt erst an, wenn es steht.
   */
  private narrow(c: Vehicle, b: Bay): boolean {
    return this.cars.some((o) => o !== c && ((o.lane === b.lane && o.s < b.s) || (o.lane.conn && o.lane.next[0] === b.lane)));
  }
  *park(c: Vehicle, b: Bay): Generator<number | void, void, void> {
    // Ein Gespann wartet vor der Kehre. Es hat bis dorthin noch keinen Weg hinein, deshalb kann der andere ausparken.
    const before = c.len > c.body ? lanes.find((l) => !l.conn && l !== b.lane && l.next.some((n) => n.next[0] === b.lane)) : undefined;
    if (before) {
      const s = before.path.len - LINE - 0.3, { note } = c;
      yield* this.driveTo(c, before, s, null, false);
      if (this.narrow(c, b)) {
        c.note = 'wartet vor der Kehre, bis dort Platz für zwei ist';
        yield* this.driveTo(c, before, s);
        while (this.narrow(c, b)) yield;
        c.note = note;
      }
    }
    yield* this.driveTo(c, b.lane, b.s, b.lat);
  }

  /** `i` zählt wie `World.gates`. */
  onCrossing(i: number): boolean {
    return this.held.has(i);
  }
  private hold(c: Vehicle): void {
    for (const l of [c.lane, c.route[0], c.route[1]]) if (l) for (const x of l.crossings) if (this.committed(c, l, x)) this.held.add(x.i);
    for (const [l, s] of this.spans(c)) for (const x of l.crossings) if (s > linked(c, l, x, -1).s - 2.9 && s - c.len < x.s + CLEAR) this.held.add(x.i);
  }
  /** Aktuelle Spur und die Spuren, auf denen das Heck noch steht (s relativ zu dieser Spur). Jeder fragt nach jedem, doch neu gerechnet wird nur, wer weitergefahren ist. */
  private spans(c: Vehicle): readonly (readonly [Lane, number])[] {
    const { spuren: alt, trail } = c.belegt;
    if (trail === c.trail && alt[0]![0] === c.lane && alt[0]![1] === c.s) return alt;
    const out: [Lane, number][] = [[c.lane, c.s]];
    let s = c.s;
    for (const l of c.trail) {
      if (s - c.len > 0) break;
      s += l.path.len;
      out.push([l, s]);
    }
    c.belegt = { trail: c.trail, spuren: out };
    return out;
  }

  /** Hat die Kreuzung samt dem Übergang gleich dahinter und fährt durch, auch wenn die Schranke jetzt schließen will. */
  private committed(c: Vehicle, l: Lane, x: Gate): boolean {
    return joinsStart(c, x) && this.locks[l.from]!.car === c.id;
  }
  /** `p` steht am Rand einer Landstraße, die er in Richtung `dx`, `dz` queren will, und auf dem Übergang rollt schon ein Wagen, der nicht mehr hält. */
  amRand(p: { readonly x: number; readonly z: number }, stellen: readonly Querung[], dx: number, dz: number): boolean {
    return stellen.some((q) => {
      const vor = (q.x - p.x) * dx + (q.z - p.z) * dz;
      if (vor < LANE_OFF + 1.1 || vor > LANE_OFF + 2) return false;
      return this.cars.some((c) => !c.parked && this.spans(c).some(([l, s]) => q.spuren.some((o) => o.l === l && s >= o.s - COURTESY + DRIN && s - c.len < o.s + 0.8)));
    });
  }
  /** Auf der Fahrbahn und kurz davor bleibt niemand für einen Plausch stehen. */
  quert(p: { readonly x: number; readonly z: number }, stellen: readonly Querung[]): boolean {
    return stellen.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4);
  }
  /** Jemand geht hinüber oder gleich los. */
  private crossed(p: { readonly x: number; readonly z: number }): boolean {
    return this.w.people.list.some((q) => {
      if (!q.visible) return false;
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (q.pose !== 'geh') return d < 1;
      return d < 2 || (d < 6.5 && Math.sin(q.heading) * dx + Math.cos(q.heading) * dz > 0.5 * d);
    });
  }
  /** Kommt ein Zug, kurz nachdem man selbst drüben wäre, lässt man es gemütlich angehen und sieht ihm zu. */
  private dawdle(c: Vehicle): number {
    const x = c.lane.land ? c.lane.crossings.find((g) => g.s - STOP > c.s && g.i < this.w.rail.crossings.length) : undefined, d = x ? x.s - STOP - c.s : 0;
    if (!x || d < 5 || d > 90) return 1;
    const pace = d / c.vmax / (this.w.rail.closesIn(x.i) + 0.5);
    return pace > 0.55 && pace < 1 ? pace : 1;
  }
  private shut(x: Gate): boolean {
    const g = this.w.gates[x.i]!;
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
    const fall = this.w.weather.snowfall, { snow } = this, mehr = (fall * 0.02 - (fall < 0.05 ? 0.0012 : 0)) * dt * this.w.weather.settling;
    for (let i = 0; i < snow.length; i++) snow[i] = Math.min(1, Math.max(0, snow[i]! + mehr));
    this.zebraCarWait.fill(0);
    for (const c of this.cars) {
      c.script.next();
      this.move(c, dt);
    }
    this.held.clear();
    for (const c of this.cars) if (!c.parked) this.hold(c);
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
    const { route } = c;
    let lead = Infinity;
    for (let i = 0; i <= route.length && base < 26; i++) {
      const l = i ? route[i - 1]! : c.lane;
      for (const o of this.cars) {
        if (o === c || o.parked) continue;
        for (const q of this.spans(o)) if (q[0] === l && (i > 0 || q[1] > c.s)) lead = Math.min(lead, base + q[1] - o.len);
      }
      for (const x of l.crossings) {

        const first = linked(c, l, x, -1), last = linked(c, l, x, 1);
        if (i === 0 && c.s > first.s - 2.9) continue;
        // Vor einer Kreuzung ohne Zwischenraum erst über das Gleis, wenn sie ihm gehört.
        const alone = joinsEnd(c, l, x) && i < route.length && this.locks[l.to]!.car !== c.id;
        if (alone || (this.shut(x) && !this.committed(c, l, x)) || lead < base + last.s + c.len + 3.4) limit = Math.min(limit, base + first.s - STOP);
      }
      const paths = landPaths.get(l);
      if (paths) for (const p of paths) {
        const d = base + p.s - COURTESY;
        if (d > -DRIN && d < 16 && this.crossed(p)) limit = Math.min(limit, Math.max(0, d));
      }
      base += l.path.len;
    }
    // Geht die Katze gleich über die Straße, hält er vor ihr.
    if (gang(this.w) >= 0 && !steckt(this.spans(c), c.len)) {
      let way = -c.s;
      for (const l of [c.lane, ...route]) {
        if (way >= 26) break;
        limit = Math.min(limit, autoHält(this.w, l, -way, c.v));
        way += l.path.len;
      }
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
    const vmax = c.vmax * curve * slip * this.dawdle(c);
    const target = Math.min(vmax, Math.sqrt(2 * 2.6 * Math.max(0, limit)));
    c.braking = target < c.v - 0.02 || c.v < 0.05;
    c.v = target < c.v ? Math.max(target, c.v - 7 * dt) : Math.min(target, c.v + 1.9 * dt);
    c.s += Math.min(c.v * dt, Math.max(0, limit));
    if (c.kind === 'räumer' && !c.lane.conn) this.snow[c.lane.id] = Math.max(0.04, this.snow[c.lane.id]! - (c.v * dt * 1.15) / c.lane.path.len);

    while (c.s > c.lane.path.len && c.route.length) {
      c.s -= c.lane.path.len;
      c.trail.unshift(c.lane);
      c.trail.length = Math.min(c.trail.length, 4);
      c.lane = c.route.shift()!;
      c.waited = 0;
    }
    if (!c.lane.conn && c.s - c.len > TAIL) {
      const lock = this.locks[c.lane.from]!;
      if (lock.car === c.id && c.trail[0]?.conn && !(c.lane.to === c.lane.from && c.s > c.lane.path.len - 10)) lock.car = -1;
    }
  }

  /** Punkt der gefahrenen Bahn, `back` hinter dem Bug. Dort läuft auch der Anhänger. */
  point(c: Vehicle, back: number, out: Pose): Pose {
    let s = c.s - back, l = c.lane;
    for (const t of c.trail) {
      if (s >= 0) break;
      l = t;
      s += t.path.len;
    }
    l.path.at(Math.max(0, s), out, c.lat);
    // Neben der Spur liegt der Boden anders als auf ihr.
    if (l.land && c.lat) out.y = heightAt(out.x, out.z);
    return out;
  }
  private a = pose();
  private b = pose();
  /** Lage des vorderen Wagens; `dy` ist der Anstieg, wo jemand danach fragt */
  pose(c: Vehicle, out: Pose & { dy?: number }): Pose {
    const f = this.point(c, c.body * 0.18, this.a), r = this.point(c, c.body * 0.82, this.b);
    out.x = (f.x + r.x) / 2;
    out.z = (f.z + r.z) / 2;
    out.y = (f.y + r.y) / 2;
    const l = Math.hypot(f.x - r.x, f.z - r.z) || 1;
    if (out.dy !== undefined) out.dy = (f.y - r.y) / l;
    // Beim seitlichen Einparken leicht einlenken
    const yaw = c.parked ? 0 : Math.max(-0.35, Math.min(0.35, (c.latGoal - c.lat) * 0.22));
    const dx = (f.x - r.x) / l, dz = (f.z - r.z) / l;
    out.dx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    out.dz = dz * Math.cos(yaw) + dx * Math.sin(yaw);
    return out;
  }
}
export const trafoStops = trafos.map((t) => nearestStop(t.x, t.z));
