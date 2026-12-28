import * as THREE from 'three';
import { zugImBerg, zuegeLeer } from '../table/roehren.ts';
import { clamp, damp, makeRng, smooth } from '../../core/math.ts';
import { pose, type Pose } from '../../core/path.ts';
import type { Person } from '../../sim/people.ts';
import type { CarKind } from '../../sim/rail.ts';
import type { Vehicle } from '../../sim/traffic.ts';
import type { World } from '../../sim/world.ts';
import { S_STATION, railFront } from '../../world/layout.ts';
import type { Folk } from '../folk/folk.ts';
import type { Lamp } from '../lightmap.ts';
import { COMMON, coach, diner, luggage, plateCoach, plateDiner, plateTail } from './coaches.ts';
import { parcelLoco, plateLoco, railbus, saturdayLoco } from './engines.ts';
import { Depot, type Draw, hash, mat } from './kit.ts';
import { CARGO, ROAD, ROAD_COMMON, carLook, castOf, paintOf, type RoadKind } from './road.ts';
import { steamLoco, tender } from './steam.ts';
import type { Look, Place, Puff, Ride } from './types.ts';
import { FAR_FLOOR, FAR_LOADS, caboose, flourWagon, glassWagon, paperWagon, parcelWagon, saltWagon, woodWagon } from './wagons.ts';

export const STOCK = {
  dampflok: steamLoco, tender, personenwagen: coach, speisewagen: diner, gepäckwagen: luggage,
  päckchenlok: parcelLoco, päckchenwagen: parcelWagon, begleitwagen: caboose, brummer: railbus,
  tellerlok: plateLoco, tellerwagen: plateCoach, tellerspeisewagen: plateDiner, tellerheck: plateTail,
  samstagslok: saturdayLoco, holzwagen: woodWagon, papierwagen: paperWagon, mehlwagen: flourWagon, glaswagen: glassWagon, salzwagen: saltWagon,
} as const satisfies Readonly<Record<string, Look>>;
export type StockId = keyof typeof STOCK;
/** Die beiden Züge des Großen Rings: Art für die Simulation, Länge und Aussehen je Wagen. Der Salzwagen steht vorn, damit er in Oberputz unter dem Löffelkran hält; GOODS in sim/freight.ts folgt dieser Reihe. */
export const CONSISTS = {
  'tellerrand-express': [['elok', 6.4, 'tellerlok'], ['wagen', 6.4, 'tellerwagen'], ['wagen', 6.4, 'tellerspeisewagen'], ['wagen', 6.4, 'tellerheck']],
  'langer-samstag': [['elok', 6.8, 'samstagslok'], ['güter', 5, 'holzwagen'], ['güter', 5, 'salzwagen'], ['güter', 5, 'papierwagen'], ['güter', 5, 'mehlwagen'], ['güter', 5, 'glaswagen']],
} as const satisfies Readonly<Record<string, readonly (readonly [CarKind, number, StockId])[]>>;
/** Der zweite Personenwagen des Winterexpress ist der Speisewagen; die Simulation unterscheidet sie nicht. */
const plain: Readonly<Record<CarKind, StockId>> = { dampflok: 'dampflok', tender: 'tender', wagen: 'personenwagen', gepäck: 'gepäckwagen', elok: 'päckchenlok', güter: 'päckchenwagen', schlusslicht: 'begleitwagen', triebwagen: 'brummer' };
const dress = (kinds: readonly CarKind[]): StockId[] => {
  let coaches = 0;
  return kinds.map((k) => (k === 'wagen' && ++coaches === 2 ? 'speisewagen' : plain[k]));
};

/** Bis hierher fein, bis dahin grob, danach die einteilige Fassung */
const NEAR = 8;
/** Mitfahrende sind viele und klein: fein erst aus nächster Nähe */
const FACE = 7;
const CROWD = /^(gast|insasse)\//;
/** Bis hierher sitzen Leute in den Fenstern */
const FOLK = 70;
const MID = 120;
const POOLS = { warm: new THREE.Color(0xffd29a), vorn: new THREE.Color(0xffe2b0), rot: new THREE.Color(0xff3010), gelb: new THREE.Color(0xff9a20), blau: new THREE.Color(0x3a78ff) };

type Spot = Pose & { dy: number };
const spot = (): Spot => ({ ...pose(), dy: 0 });
/** Gleispunkt `d` hinter der Zugspitze */
type Rails = (d: number, out: Spot) => void;
type RailUnit = {
  readonly id: string; readonly name: string; readonly looks: readonly StockId[]; readonly cars: readonly { readonly len: number; readonly back: number }[];
  readonly at: (i: number, out: Spot) => void; readonly rails: Rails; readonly v: () => number;
  readonly stand: () => number; readonly fill: (car: number) => number;
};
/** Sekunden, die ein Zug schon hält; −1, wenn er fährt */
const stood = (t: { readonly state: string; readonly timer: number }): number => (t.state === 'hält' ? t.timer : -1);
class Meter {
  way = 0;
  last = 0;
  tour = 0;
  counted = false;
  level = 2;
  dist = 0;
  open = 0;
  work = 0;
  steer = 0;
  yaw = Number.NaN;
  snow = 0;
  private x = Number.NaN;
  private z = 0;
  /** Weg aus der wirklichen Bewegung: So rutscht kein Rad, auch wenn die Simulation den Schritt kürzt. */
  move(o: Pose): number {
    const d = Number.isNaN(this.x) ? 0 : (o.x - this.x) * o.dx + (o.z - this.z) * o.dz, step = Math.abs(d) > 4 ? 0 : d;
    this.x = o.x;
    this.z = o.z;
    this.last = this.way;
    this.way += step;
    return step;
  }
}

class Rider implements Ride {
  readonly body = new THREE.Matrix4();
  len = 1; seed = 0; time = 0; v = 0; way = 0; before = 0; level: 0 | 1 = 0; folk = true; night = 0; snow = 0; open = 0; work = 0; fill = 1; light = 1; brake = 0; hue = 0; steer = 0; tour = 0;
  readonly taken = new Set<number>();
  /** Fernfassung: Teile bleiben weg, große Dampfwolken nicht */
  silent = false;
  dist = 0;
  dt = 0;
  rails: Rails | null = null;
  head = 0;
  private readonly depot: Depot;
  private readonly puffs: Puff[];
  private readonly rng = makeRng(1207);
  private readonly a = new THREE.Matrix4();
  private readonly t = new THREE.Matrix4();
  private readonly frames = Array.from({ length: 6 }, () => new THREE.Matrix4());
  private next = 0;
  private readonly p = spot();
  private readonly f = spot();
  private readonly r = spot();
  private readonly u = new THREE.Vector3();

  constructor(depot: Depot, puffs: Puff[]) {
    this.depot = depot;
    this.puffs = puffs;
  }
  track(z: number): THREE.Matrix4 {
    if (!this.rails) return this.body;
    const d = this.head - z, { p, f, r } = this;
    this.rails(d, p);
    // Richtung aus zwei Punkten: Die Tangente des Wegs kennt den Verzug einer Ausweiche nicht.
    this.rails(d - 0.2, f);
    this.rails(d + 0.2, r);
    const m = this.frames[(this.next = (this.next + 1) % this.frames.length)]!;
    return mat(m, p.x, p.y, p.z, -Math.atan2(f.y - r.y, 0.4), Math.atan2(f.x - r.x, f.z - r.z));
  }
  put(name: string, at: THREE.Matrix4, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, color?: THREE.Color): void {
    if (this.silent) return;
    this.depot.put(name, this.t.multiplyMatrices(at, mat(this.a, x, y, z, rx, ry, rz, sx, sy, sz)), this.dist > FACE && CROWD.test(name) ? 1 : this.level, color);
  }
  puff(x: number, y: number, z: number, size: number, tone: number, life: number, vy: number, back = 0, dense = 0): void {
    if (this.silent && size < 0.3) return;
    const p = this.u.set(x, y, z).applyMatrix4(this.body), e = this.body.elements;
    this.puffs.push([p.x, p.y, p.z, size, tone, life, vy, e[8]! * this.v * back, e[10]! * this.v * back, dense]);
  }
  every(each: number, shift = 0): boolean {
    return Math.floor((this.way + shift) / each) !== Math.floor((this.before + shift) / each);
  }
  tick(rate: number): boolean {
    return this.rng() < rate * this.dt;
  }
}

type Berth = { readonly car: number; readonly seat: number };
/** Wer am Fenster sitzt, dreht sich ein Stück zu ihm hin. */
const TURN = 0.9;
/** So hoch sitzt eine Figur über ihren Füßen. */
const LAP = 0.31;
const AT = spot();
/** Man setzt sich auf die Seite, von der man kam, nahe der Stelle, an der man einstieg. */
function berth({ cars, looks }: Pick<RailUnit, 'cars' | 'looks'>, w: World, p: Person, full: (b: Berth) => boolean = () => false): Berth | null {
  const ring = w.people.travel.train(p), last = cars.at(-1)!;
  let along: number, side: number;
  if (ring) {
    // Unterwegs steht ein Ringreisender für die Welt in der Mitte seines Wagens.
    const away = cars.map((_, i) => { w.ring.line.carPose(ring, i, AT); return Math.hypot(AT.x - p.x, AT.z - p.z); }), c = cars[away.indexOf(Math.min(...away))]!;
    along = c.back + c.len / 2 + ((p.id % 5) - 2) * 1.1;
    side = p.id % 2 ? 1 : -1;
  } else {
    // Die Züge der Stadt halten mit ihrer Mitte in der Mitte des Bahnsteigs.
    railFront.at(S_STATION, AT);
    along = (last.back + last.len) / 2 - (p.x - AT.x) * AT.dx - (p.z - AT.z) * AT.dz;
    side = Math.sign((p.x - AT.x) * AT.dz - (p.z - AT.z) * AT.dx) || 1;
  }
  let best: Berth | null = null, cost = Infinity;
  cars.forEach((c, car) => (STOCK[looks[car]!] as Look).seats?.at.forEach(([x, z], seat) => {
    const k = Math.abs(c.back + c.len / 2 - z - along) + (Math.sign(x) === side ? 0 : 4);
    if (k >= cost || full({ car, seat })) return;
    best = { car, seat };
    cost = k;
  }));
  return best;
}
/** Setzt `out` auf den Kopf Herrn Eiligs an seinem Zugfenster, `heading` zeigt durch das Fenster hinaus. false, wenn er in keinem Zug der Stadt sitzt. */
export function atWindow(w: World, out: { x: number; y: number; z: number; heading: number }): boolean {
  const { eilig: p } = w.people, t = w.rail.trains.find((q) => q.name === p.aboard);
  if (!t) return false;
  const looks = dress(t.cars.map((c) => c.kind)), b = berth({ cars: t.cars, looks }, w, p);
  if (!b) return false;
  const { at, y } = (STOCK[looks[b.car]!] as Look).seats!, [x, z] = at[b.seat]!;
  w.rail.carPose(t, b.car, AT);
  Object.assign(out, { x: AT.x + AT.dz * x + AT.dx * z, y: y + 0.6, z: AT.z - AT.dx * x + AT.dz * z, heading: Math.atan2(AT.dx, AT.dz) + (Math.sign(x) * Math.PI) / 2 });
  return true;
}

export type Ring = {
  /** Aussehen je Fahrzeugkennung; ohne Angabe nach der Art des Wagens */
  readonly looks?: Readonly<Record<string, readonly StockId[]>>;
  /** Füllstand 0…1 eines Wagens */
  readonly fill?: (w: World, train: string, car: number) => number;
};
export type Eye = Place & { heading: number; pitch: number };

/**
 * Alles, was auf Schienen und Straßen fährt. `lamps`, `tracks` (Reifenspuren) und `puffs` (Dampf und Rauch) gelten für das laufende Bild.
 * Die Kamera bestimmt die Feinheit, `eye` liefert den Blick aus dem Führerstand.
 */
export class Rolling {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  readonly tracks: { x: number; z: number; ry: number; w: number; l: number; k: number }[] = [];
  readonly puffs: Puff[] = [];
  /** Bewohner, die gerade mitfahren, an ihrem Fensterplatz; gezeichnet wie draußen */
  readonly riders: Folk[] = [];
  readonly depot: Depot;
  /** Woran man sieht, was ein Straßenfahrzeug tut. Neue Arten (Bus, Müllwagen …) hängen sich hier ein. */
  deed: (w: World, c: Vehicle) => Deed = deedOf;
  private readonly units: RailUnit[];
  /** Die Welt des laufenden Bildes */
  private w: World;
  private readonly meters = new Map<string, Meter>();
  private readonly seated = new Map<number, Berth & { readonly unit: RailUnit; readonly figure: Folk }>();
  private readonly rider: Rider;
  private readonly spare: Lamp[] = [];
  private readonly o = spot();
  private readonly cam = new THREE.Vector3();

  constructor(w: World, ring: Ring = {}) {
    this.w = w;
    const parts: Record<string, Draw> = { ...COMMON, ...ROAD_COMMON, ...FAR_LOADS };
    for (const [id, l] of Object.entries<Look>(STOCK)) Object.assign(parts, l.parts, { [`fern/${id}`]: l.far });
    for (const [id, l] of Object.entries<Look>(ROAD)) Object.assign(parts, l.parts, { [`fern/${id}`]: l.far });
    for (const s of ['limousine', 'flitzer', 'kombi', 'forst']) parts[`fern/auto/${s}`] = carLook(`auto/${s}/ski/1`).far;
    this.depot = new Depot(parts, 2400);
    this.group.add(this.depot.mesh);
    this.rider = new Rider(this.depot, this.puffs);

    // Gemerkt wird nur die Stelle im Fahrplan: Der Zug selbst ist in jeder Welt ein anderer.
    this.units = w.rail.trains.map((t, n): RailUnit => ({
      id: t.name, name: t.name, cars: t.cars, looks: dress(t.cars.map((c) => c.kind)),
      at: (i, out) => {
        this.w.rail.carPose(this.w.rail.trains[n]!, i, out);
        out.dy = 0;
      },
      rails: (d, out) => {
        // Vor der Spitze gibt es keinen Gleispunkt der Simulation: geradeaus verlängern
        this.w.rail.point(this.w.rail.trains[n]!, Math.max(0, d), out);
        if (d < 0) {
          out.x -= out.dx * d;
          out.z -= out.dz * d;
        }
      },
      v: () => this.w.rail.trains[n]!.v, stand: () => stood(this.w.rail.trains[n]!), fill: () => 1,
    }));
    w.ring.line.vehicles.forEach((v, n) => {
      const kinds = v.cars.map((c) => c.kind), now = () => this.w.ring.line.vehicles[n]!;
      if (kinds.includes('boot')) return;
      this.units.push({
        id: v.id, name: v.name, cars: v.cars, looks: ring.looks?.[v.id] ?? dress(kinds as CarKind[]),
        at: (i, out) => void this.w.ring.line.carPose(now(), i, out),
        rails: (d, out) => void this.w.ring.line.path.at(now().s + v.len / 2 - d, out),
        v: () => now().v, stand: () => stood(now()), fill: (car) => ring.fill?.(this.w, v.id, car) ?? 1,
      });
    });
  }

  private meter(id: string): Meter {
    let m = this.meters.get(id);
    if (!m) this.meters.set(id, (m = new Meter()));
    return m;
  }
  /** Stufe 0…2 nach Abstand; beim Zurückkehren muss man ein Stück näher heran, damit an der Grenze nichts springt. */
  private grade(m: Meter, o: Pose, camera?: THREE.Camera): number {
    if (!camera) {
      m.dist = FOLK;
      return (m.level = 1);
    }
    const d = m.dist = this.cam.distanceTo(P.set(o.x, o.y + 1, o.z)), k = (l: number) => (m.level <= l ? 1.06 : 1);
    return (m.level = d < NEAR * k(0) ? 0 : d < MID * k(1) ? 1 : 2);
  }
  private light(x: number, z: number, r: number, power: number, kind: keyof typeof POOLS): void {
    const i = this.lamps.length, l = (this.spare[i] ??= { x: 0, z: 0, r: 1, color: POOLS.warm, q: -1, power: 0 });
    l.x = x;
    l.z = z;
    l.r = r;
    l.power = power;
    l.color = POOLS[kind];
    this.lamps.push(l);
  }
  private seat(o: Spot, len: number): void {
    mat(this.rider.body, o.x, o.y, o.z, -Math.atan(o.dy), Math.atan2(o.dx, o.dz));
    this.rider.len = len;
  }

  update(w: World, dt: number, camera?: THREE.Camera): void {
    const r = this.rider, o = this.o;
    // Wege, Schnee und Türen der Wagen gehören zur Welt, in der sie fuhren.
    if (w !== this.w) {
      this.meters.clear();
      this.seated.clear();
    }
    this.w = w;
    this.board(w);
    if (camera) camera.getWorldPosition(this.cam);
    this.depot.begin();
    this.lamps.length = this.tracks.length = this.puffs.length = 0;
    r.time = w.time;
    r.dt = dt;
    r.night = 1 - smooth(0.12, 0.62, w.daylight);
    const cover = clamp((w.weather.cover - 0.15) / 0.7);

    zuegeLeer();
    for (const u of this.units) {
      const m = this.meter(u.id), stand = u.stand(), last = u.cars.at(-1)!;
      zugImBerg(last.back + last.len, u.rails);
      u.at(0, o);
      m.move(o);
      // Vier Sekunden nach dem Halt sitzen andere Leute da
      if (stand < 0) m.counted = false;
      else if (stand > 4 && !m.counted) {
        m.counted = true;
        m.tour++;
      }
      Object.assign(r, { v: u.v(), way: m.way, before: m.last, light: 1, brake: 0, open: 0, work: 0, steer: 0, tour: m.tour, hue: 0, snow: cover, rails: u.rails });
      u.cars.forEach((c, i) => {
        const id = u.looks[i]!, look: Look = STOCK[id];
        u.at(i, o);
        this.seat(o, c.len);
        r.head = c.back + c.len / 2;
        r.seed = hash(i * 7.7 + u.id.length);
        r.fill = clamp(u.fill(i));
        const q = this.meter(`${u.id}/${i}`), g = this.grade(q, o, camera);
        r.dist = q.dist;
        r.folk = q.dist < FOLK;
        this.settle(u, i, look);
        this.show(id, look, g);
        if (g === 2) {
          const load = `${id.replace('wagen', '')}/fern`;
          if (load in FAR_LOADS && r.fill > 0.03) r.put(load, r.body, 0, FAR_FLOOR, 0, 0, 0, 0, 1, 0.25 + 0.75 * r.fill, 1);
        }
        for (const p of look.pools) this.light(o.x + o.dx * p.z, o.z + o.dz * p.z, p.r, p.power, p.kind);
      });
    }

    r.rails = null;
    r.taken.clear();
    for (const c of w.traffic.cars) this.road(w, c, dt, camera, cover);
    this.depot.end();
  }
  /** Wer eingestiegen ist, bekommt einen Platz und behält ihn bis zum Aussteigen. */
  private board(w: World): void {
    const { eilig, list } = w.people;
    // Herr Eilig zuerst: Wo er sitzt, muss auch der Film wissen, darum macht ihm jeder Platz.
    for (const p of [eilig, ...list]) {
      const old = this.seated.get(p.id), unit = p.aboard && !p.visible ? this.units.find((u) => u.name === p.aboard) : undefined;
      if (old?.unit === unit) continue;
      this.seated.delete(p.id);
      const others = [...this.seated].filter(([, s]) => s.unit === unit), b = unit && berth(unit, w, p, p === eilig ? undefined : (q) => others.some(([, s]) => s.car === q.car && s.seat === q.seat));
      if (!b) continue;
      for (const [id, s] of others) if (s.car === b.car && s.seat === b.seat) this.seated.delete(id);
      this.seated.set(p.id, { ...b, unit, figure: { x: 0, y: 0, z: 0, heading: 0, phase: p.phase, size: p.size, coat: p.coat, hat: p.hat, name: p.name, kind: p.kind, pose: 'sitz', hold: '', carry: false, alpha: 0 } });
    }
    this.riders.length = 0;
    for (const s of this.seated.values()) this.riders.push(s.figure);
  }
  /** Setzt die Bewohner dieses Wagens auf ihre Plätze. */
  private settle(u: RailUnit, car: number, look: Look): void {
    const { taken, body, folk } = this.rider;
    taken.clear();
    for (const s of this.seated.values()) {
      if (s.unit !== u || s.car !== car) continue;
      taken.add(s.seat);
      const { at, y } = look.seats!, [x, z, ry] = at[s.seat]!, e = body.elements, aside = (Math.sign(x) * Math.PI) / 2 - ry;
      P.set(x, y - LAP, z).applyMatrix4(body);
      Object.assign(s.figure, { x: P.x, y: P.y, z: P.z, alpha: folk ? 1 : 0, heading: Math.atan2(e[8]!, e[10]!) + ry + clamp(Math.atan2(Math.sin(aside), Math.cos(aside)), -TURN, TURN) });
    }
  }
  /** Feine Fassung oder die einteilige; Letztere lässt den Dampf stehen, damit der Zug auch von fern raucht. */
  private show(far: string, look: Look, grade: number, color?: THREE.Color): void {
    const r = this.rider;
    r.level = grade === 0 ? 0 : 1;
    if (grade === 2) {
      r.silent = false;
      r.put(`fern/${far}`, r.body, 0, 0, 0, 0, 0, 0, 1, 1, 1, color);
      r.silent = true;
    }
    look.show(r);
    r.silent = false;
  }

  private road(w: World, c: Vehicle, dt: number, camera: THREE.Camera | undefined, cover: number): void {
    const r = this.rider, o = this.o, m = this.meter(`auto${c.id}`), kind = c.kind as RoadKind;
    w.traffic.pose(c, o);
    o.dy = 0;
    const step = m.move(o), yaw = Math.atan2(o.dx, o.dz);
    // Einschlag aus der Krümmung der gefahrenen Bahn (Einspurmodell)
    if (step > 0.004 && !Number.isNaN(m.yaw)) {
      const turn = Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw));
      m.steer = damp(m.steer, clamp(Math.atan((turn / step) * 0.64 * c.len), -0.6, 0.6), 9, dt);
    }
    m.yaw = yaw;
    const a = this.deed(w, c);
    m.open = damp(m.open, a.open, 3, dt);
    m.work = damp(m.work, a.work, 1.4, dt);
    // Wer steht, schneit ein; wer fährt, behält eine dünne Mütze.
    m.snow = damp(m.snow, cover * (c.parked ? 1 : 0.55), c.parked ? 0.05 : 0.6, dt);
    Object.assign(r, { v: c.v, way: m.way, before: m.last, light: c.light, brake: c.braking ? 1 : 0, open: m.open, work: m.work, steer: m.steer, tour: 0, hue: c.hue, snow: m.snow, seed: hash(c.id * 3.3), fill: a.fill });
    this.seat(o, c.len);
    const cast = kind === 'pkw' || kind === 'kombi' ? castOf(c.name, kind, c.id) : null, look = cast ? carLook(cast) : ROAD[kind as keyof typeof ROAD];
    const g = this.grade(m, o, camera);
    r.dist = m.dist;
    r.folk = m.dist < FOLK;
    this.show(cast ? `auto/${cast.split('/')[1]}` : kind, look, g, paintOf(kind, c.hue));

    const F = c.len / 2;
    if (c.light > 0.02) {
      this.light(o.x + o.dx * (F + 2.3), o.z + o.dz * (F + 2.3), 3.4, c.light, 'vorn');
      this.light(o.x - o.dx * (F + 0.5), o.z - o.dz * (F + 0.5), 1.4, (c.braking ? 0.8 : 0.35) * c.light, 'rot');
      for (const p of look.pools) this.light(o.x + o.dx * p.z, o.z + o.dz * p.z, p.r, p.power * c.light * (p.kind === 'warm' ? 1 : 0.65 + 0.35 * Math.sin(w.time * 5)), p.kind);
    }
    if (c.v > 0.1) {
      if (kind === 'räumer') this.tracks.push({ x: o.x + o.dx * (F + 0.3), z: o.z + o.dz * (F + 0.3), ry: yaw, w: 2.5, l: 1.1, k: 0.6 });
      else {
        const s = kind === 'fahrrad' ? 0 : kind === 'pferdeschlitten' ? 0.44 : 0.62, k = Math.min(0.5, 0.5 * dt * c.v), narrow = s < 0.5 ? 0.16 : 0.42;
        for (const q of s ? [-s, s] : [0]) this.tracks.push({ x: o.x - o.dz * q, z: o.z + o.dx * q, ry: yaw, w: narrow, l: 1.2, k });
      }
    }
  }

  /** Augenpunkt im Führerstand des Zugs mit diesem Namen, oder null, wenn er keinen hat */
  eye(id: string, out: Eye): Eye | null {
    const u = this.units.find((q) => q.id === id), e = u && (STOCK[u.looks[0]!] as Look).eye;
    if (!u || !e) return null;
    const o = this.o;
    u.at(0, o);
    this.seat(o, u.cars[0]!.len);
    P.set(e.x, e.y, e.z).applyMatrix4(this.rider.body);
    return Object.assign(out, { x: P.x, y: P.y, z: P.z, heading: Math.atan2(o.dx, o.dz), pitch: Math.atan(o.dy) });
  }
  /** Räder und Stöße für den Klang: gefahrener Weg des Zugs */
  way(id: string): number {
    return this.meters.get(id)?.way ?? 0;
  }
}
const P = new THREE.Vector3();

export type Deed = { readonly open: number; readonly work: number; readonly fill: number };
/** Was ein Fahrzeug gerade tut, abgelesen an der Simulation */
export function deedOf(w: World, c: Vehicle): Deed {
  if (c.kind === 'lieferwagen') {
    const loads = w.parcels.list.some((p) => p.state === 'wagen' && p.carrier === c.id && p.t < 1), out = !c.parked && c.v < 0.05 && !!w.people.couriers[c.id]?.visible;
    const stowed = w.parcels.list.filter((p) => p.state === 'wagen' && p.carrier === c.id && p.t >= 1).length;
    return { open: c.note.startsWith('lädt') || loads || out ? 1 : 0, work: 0, fill: Math.min(1, stowed / CARGO.length) };
  }
  if (c.kind === 'räumer') return { open: 0, work: c.note.startsWith('räumt') ? 1 : 0, fill: c.note.startsWith('räumt') || c.note.startsWith('fährt zurück') ? 0.55 : 1 };
  if (c.kind === 'elektro') return { open: 0, work: w.power.working >= 0 ? 1 : 0, fill: 1 };
  return { open: 0, work: 0, fill: 1 };
}
