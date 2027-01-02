import * as THREE from 'three';
import { imFreien, zugImBerg, zuegeLeer } from '../table/roehren.ts';
import { clamp, damp, makeRng, smooth } from '../../core/math.ts';
import { pose, type Pose } from '../../core/path.ts';
import { aufSitz } from '../../sim/sitz.ts';
import type { Person } from '../../sim/people.ts';
import { SACK, stock } from '../../sim/gaben.ts';
import type { CarKind } from '../../sim/rail.ts';
import { BUS_DWELL, type Vehicle } from '../../sim/traffic.ts';
import { gehupt } from '../../sim/antworten.ts';
import type { World } from '../../sim/world.ts';
import { S_STATION, floorAt, heightAt, houses, railFront, walk } from '../../world/layout.ts';
import { ringStops } from '../../world/table/network.ts';
import { dabei } from '../fein.ts';
import type { Folk } from '../folk/folk.ts';
import type { Lamp } from '../lightmap.ts';
import { abgerückt, commute, face, livelier, type Commuter } from '../cabin/company.ts';
import type { Eye, Mirrored, Seat, Sight, Stop } from '../cabin/types.ts';
import type { Ridden } from '../cabin/view.ts';
import { COMMON, coach, diner, luggage, plateCoach, plateDiner, plateTail } from './coaches.ts';
import { fridayLoco, parcelLoco, plateLoco, railbus, saturdayLoco } from './engines.ts';
import { Depot, type Draw, hash, mat, rod } from './kit.ts';
import { CARGO, ROAD, ROAD_COMMON, carLook, castOf, paintOf, roadLook, type RoadKind } from './road.ts';
import { steamLoco, tender } from './steam.ts';
import type { Look, Puff, Ride } from './types.ts';
import { FAR_FLOOR, FAR_LOADS, caboose, flourWagon, fridayWagon, glassWagon, paperWagon, parcelWagon, saltWagon, showGift, woodWagon } from './wagons.ts';

export const STOCK = {
  dampflok: steamLoco, tender, personenwagen: coach, speisewagen: diner, gepäckwagen: luggage,
  päckchenlok: parcelLoco, freitagslok: fridayLoco, päckchenwagen: parcelWagon, freitagswagen: fridayWagon, begleitwagen: caboose, brummer: railbus,
  tellerlok: plateLoco, tellerwagen: plateCoach, tellerspeisewagen: plateDiner, tellerheck: plateTail,
  samstagslok: saturdayLoco, holzwagen: woodWagon, papierwagen: paperWagon, mehlwagen: flourWagon, glaswagen: glassWagon, salzwagen: saltWagon,
} as const satisfies Readonly<Record<string, Look>>;
export type StockId = keyof typeof STOCK;
/** Alles, worin man sitzen kann */
const LOOKS: Readonly<Record<StockId | keyof typeof ROAD, Look>> = { ...ROAD, ...STOCK };
/** Die Züge des Großen Rings: Art für die Simulation, Länge und Aussehen je Wagen. Der Salzwagen steht vorn, damit er in Oberputz unter dem Löffelkran hält; GOODS in sim/freight.ts folgt dieser Reihe. */
export const CONSISTS = {
  'tellerrand-express': [['elok', 6.4, 'tellerlok'], ['wagen', 6.4, 'tellerwagen'], ['wagen', 6.4, 'tellerspeisewagen'], ['wagen', 6.4, 'tellerheck']],
  'langer-samstag': [['elok', 6.8, 'samstagslok'], ['güter', 5, 'holzwagen'], ['güter', 5, 'salzwagen'], ['güter', 5, 'papierwagen'], ['güter', 5, 'mehlwagen'], ['güter', 5, 'glaswagen']],
  'kurzer-freitag': [['elok', 5.6, 'freitagslok'], ['güter', 5, 'freitagswagen'], ['gepäck', 5.6, 'gepäckwagen']],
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
/** Zug oder Bus, in dem man mitfahren kann */
type Carrier = {
  readonly id: string; readonly name: string; readonly looks: readonly (keyof typeof LOOKS)[]; readonly cars: readonly { readonly len: number; readonly back: number }[];
  readonly at: (i: number, out: Spot) => void; readonly rails: Rails; readonly v: () => number;
  readonly stand: () => number; readonly fill: (car: number) => number;
  /** Wo er steht oder als Nächstes hält, und wie weit es bis dorthin ist */
  readonly next: () => { readonly name: string; readonly dist: number; readonly ruf?: boolean } | null;
  /** Wo man an diesem Halt wartet; ohne Angabe am nächsten Fußweg */
  readonly wait?: () => readonly [x: number, z: number] | undefined;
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

/** So lange winken Lokführer und Fahrgäste, wenn ihr Zug gehupt hat, in Sekunden. */
const WINKT = 2.6;
class Rider implements Ride {
  readonly body = new THREE.Matrix4();
  len = 1; seed = 0; time = 0; v = 0; way = 0; before = 0; level: 0 | 1 = 0; folk = true; night = 0; snow = 0; open = 0; work = 0; fill = 1; light = 1; brake = 0; hue = 0; steer = 0; tour = 0;
  readonly taken = new Set<number>();
  ridden = false;
  /** Teile, an deren Stelle der Innenraum tritt */
  hides: readonly string[] = [];
  /** Setzt statt der einfachen Puppe eine richtige Figur auf den Platz. */
  host: ((name: string, x: number, y: number, z: number, ry: number) => void) | null = null;
  /** Fernfassung: Teile bleiben weg, große Dampfwolken nicht */
  silent = false;
  /** Weder im Bild noch sein Schatten: Dampf und Licht gelten trotzdem, sie reichen weiter. */
  fort = false;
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
    if (!this.rails || this.silent || this.fort) return this.body;
    const d = this.head - z, { p, f, r } = this;
    this.rails(d, p);
    // Richtung aus zwei Punkten: Die Tangente des Wegs kennt den Verzug einer Ausweiche nicht.
    this.rails(d - 0.2, f);
    this.rails(d + 0.2, r);
    const m = this.frames[(this.next = (this.next + 1) % this.frames.length)]!;
    return mat(m, p.x, p.y, p.z, -Math.atan2(f.y - r.y, 0.4), Math.atan2(f.x - r.x, f.z - r.z));
  }
  put(name: string, at: THREE.Matrix4, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, color?: THREE.Color): void {
    if (this.silent || this.fort || this.hides.includes(name)) return;
    if (this.host && name.startsWith('gast/')) return this.host(name, x, y, z, ry);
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

/** Wie viel es auf einer Seite zu sehen gibt, 0 bis 2: freier Blick über die Schneewehen, Häuser und Leute */
function outlook(w: World, o: { x: number; y: number; z: number }, course: number, side: number, eye: number): number {
  const c = Math.cos(course), s = Math.sin(course), at = (u: number, v: number): readonly [number, number] => [o.x + u * side * c + v * s, o.z - u * side * s + v * c];
  let open = 0, life = 0;
  for (const v of [-2, 3, 8]) for (const u of [3, 5, 8, 13]) if (heightAt(...at(u, v)) < o.y + eye - 0.25) open += 1 / 12;
  const [x, z] = at(15, 3), near = (q: { x: number; z: number }, d: number) => Math.hypot(q.x - x, q.z - z) < d;
  for (const h of houses) if (near(h, 16)) life += 0.15;
  for (const p of w.people.list) if (p.visible && near(p, 14)) life += 0.1;
  return open * open + Math.min(1, life) * open;
}
/** Der Platz gegenüber am selben Fenster, -1: keiner */
const across = (at: readonly Seat[], s: number): number => {
  const [mx, mz, turn] = at[s]!;
  return at.findIndex(([x, z, ry]) => x === mx && Math.cos(ry) * Math.cos(turn) < 0 && Math.abs(z - mz) < 1 && (z - mz) * Math.cos(turn) > 0);
};
/** Der Platz davor, -1: keiner */
const ahead = (at: readonly Seat[], s: number): number => {
  const [mx, mz, turn] = at[s]!;
  return at.findIndex(([x, z]) => x === mx && (z - mz) * Math.cos(turn) > 0 && Math.abs(z - mz) < 1);
};
type Berth = { readonly car: number; readonly seat: number };
type Sitter = Berth & { readonly unit: Carrier; readonly figure: Folk };
/** Wer am Fenster sitzt, dreht sich ein Stück zu ihm hin. */
const TURN = 0.9;
/** So hoch liegt die Sitzfläche über dem Wagenboden. */
const LAP = 0.31;
/** Höhe einer Figur im Wagen, sitzend oder auf dem Weg durch den Gang */
const hoch = (sitz: number, f: { readonly size: number; readonly pose?: string }): number => (f.pose === 'sitz' ? aufSitz(sitz, f.size) : sitz - LAP);
const AT = spot();
/** Man setzt sich auf die Seite, von der man kam, nahe der Stelle, an der man einstieg. */
function berth({ cars, looks }: Pick<Carrier, 'cars' | 'looks'>, w: World, p: Person, full: (b: Berth) => boolean = () => false): Berth | null {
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
  cars.forEach((c, car) => { const { seats, cabin } = LOOKS[looks[car]!]; seats?.at.forEach(([x, z], seat) => {
    // Herr Eilig sitzt so, dass ihm jemand gegenübersitzen kann: der Betrachter oder die Filmkamera.
    if (p === w.people.eilig && cabin && !cabin.best.includes(seat)) return;
    const k = Math.abs(c.back + c.len / 2 - z - along) + (Math.sign(x) === side ? 0 : 4);
    if (k >= cost || full({ car, seat })) return;
    best = { car, seat };
    cost = k;
  }); });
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
/**
 * Filmkamera auf dem Platz gegenüber Herrn Eilig: `pos` in Kinderhöhe, `look` zwischen seinem Gesicht und dem Fenster. Sie wiegt sich nicht. Gesicht und Fenster passen zusammen ins Bild ab einem Bildwinkel von etwa 50 quer und 80 hochkant (`tall`).
 * false, wenn er nicht in einem eingerichteten Wagen sitzt. Den Innenraum zeigt `Rolling.beside`, je Bild gerufen.
 */
export function besideWindow(w: World, pos: THREE.Vector3, look: THREE.Vector3, tall = false): boolean {
  const { eilig: p } = w.people, t = w.rail.trains.find((q) => q.name === p.aboard);
  if (!t) return false;
  const looks = dress(t.cars.map((c) => c.kind)), b = berth({ cars: t.cars, looks }, w, p), { seats, cabin } = b ? STOCK[looks[b.car]!] as Look : {};
  if (!b || !seats || !cabin) return false;
  const turn = tall ? GAZE.tall : FILM, [x, z, ry] = seats.at[across(seats.at, b.seat)]!, s = Math.sign(x), f = Math.cos(ry), fx = x - s * GAZE.aisle, fz = z - f * GAZE.back;
  w.rail.carPose(t, b.car, AT);
  const put = (v: THREE.Vector3, u: number, h: number, l: number): void => void v.set(AT.x + AT.dz * u + AT.dx * l, seats.y + h, AT.z - AT.dx * u + AT.dz * l);
  put(pos, fx, GAZE.up, fz);
  put(look, fx + s * Math.sin(turn), GAZE.up - 0.04, fz + f * Math.cos(turn));
  return true;
}

export type Ring = {
  /** Aussehen je Fahrzeugkennung; ohne Angabe nach der Art des Wagens */
  readonly looks?: Readonly<Record<string, readonly StockId[]>>;
  /** Füllstand 0…1 eines Wagens */
  readonly fill?: (w: World, train: string, car: number) => number;
};
/** So weit zum Fenster schaut die Filmkamera; er sitzt damit rechts oder links im Drittel. */
const FILM = 0.62;
/** So weit abseits vom Betrachter geht man durch den Gang, und so schnell erscheint oder verschwindet ein Bewohner an seinem Platz, in s. */
const LANE = 0.1, BLEND = 0.6;
/** Der Platz des Betrachters. Er gilt für das nächste Bild; wer nicht wieder fragt, ist ausgestiegen. */
type Mine = Berth & { readonly unit: Carrier; /** Platz gegenüber, -1: keiner */ readonly facing: number; readonly changed: boolean; asked: boolean; /** Weltzeit des letzten Bildes und wie weit der Kopf von selbst über den Gang schaut */ at: number; over: number; across: boolean; next: number; /** Noch kein Bild gezeigt: Beim Einsteigen sitzen alle schon. */ fresh: boolean };
/** Auge in Kinderhöhe über der Sitzfläche, etwas zum Gang gelehnt: So stehen Fensterrahmen, Tischchen und Gegenüber im Bild. Hochkant schaut man weiter nach vorn, sonst fehlt das Gesicht. ahead: ohne Gegenüber, mit Blick auf Fahrer und Straße. */
const GAZE = { up: 0.65, aisle: 0.22, back: 0.05, wide: 0.86, tall: 0.5, ahead: 0.42, look: { side: 2, up: 0.4, down: 0.45 } } as const;

/**
 * Alles, was auf Schienen und Straßen fährt. `lamps`, `tracks` (Reifenspuren) und `puffs` (Dampf und Rauch) gelten für das laufende Bild.
 * Die Kamera bestimmt die Feinheit, `eye` liefert den Blick aus dem Führerstand.
 */
/** So weit ragt etwas höchstens über den Wagen hinaus. */
const ÜBER = 4;
/** Winkender Arm des Lokführers ab dem Fenster, Hand nach oben */
const arm: Draw = (g) => {
  rod(g, [0.06, -0.04, 0], [0, 0.3, 0], 0.052, 0x2f4f7a);
  g.ball(0.075, 0, 0.36, 0, 0xc23a35, { sy: 1.2, sz: 0.7 }, 8);
};
export class Rolling {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  readonly tracks: { x: number; z: number; ry: number; w: number; l: number; k: number }[] = [];
  readonly puffs: Puff[] = [];
  /** Bewohner, die gerade mitfahren, an ihrem Fensterplatz; gezeichnet wie draußen */
  readonly riders: Folk[] = [];
  readonly depot: Depot;
  /** Woran man sieht, was ein Straßenfahrzeug tut. Neue Arten (Müllwagen …) hängen sich hier ein. */
  deed: (w: World, c: Vehicle) => Deed = deedOf;
  private readonly units: Carrier[];
  /** Linienbusse; `road` zeichnet sie. */
  private readonly buses: Carrier[];
  /** Die Welt des laufenden Bildes */
  private w: World;
  private readonly meters = new Map<string, Meter>();
  private readonly seated = new Map<number, Sitter>();
  /** Ausgestiegen, im eigenen Wagen aber noch nicht ganz fort */
  private parting: Sitter[] = [];
  /** Der Wagen, in dem der Betrachter sitzt */
  ridden: Ridden | null = null;
  /** Nummer des Zugs, dessen Lokführer gerade hinauswinkt */
  winkt: number | null = null;
  /** Ruhige Bewegung: Niemand hüpft. */
  ruhig = false;
  private mine: Mine | null = null;
  private readonly coach = new THREE.Matrix4();
  private readonly crowd: Mirrored[] = [];
  /** Namenlose im eigenen Wagen, je Platz und Aussehen eine Figur */
  private readonly hosts = new Map<string, Commuter>();
  private readonly rider: Rider;
  private readonly spare: Lamp[] = [];
  private readonly o = spot();
  private readonly cam = new THREE.Vector3();

  constructor(w: World, ring: Ring = {}) {
    this.w = w;
    const parts: Record<string, Draw> = { gruß: arm, ...COMMON, ...ROAD_COMMON, ...FAR_LOADS };
    for (const [id, l] of Object.entries<Look>(STOCK)) Object.assign(parts, l.parts, { [`fern/${id}`]: l.far });
    for (const [id, l] of Object.entries<Look>(ROAD)) Object.assign(parts, l.parts, { [`fern/${id}`]: l.far }, l.tow && { [`fern/${id}/anhänger`]: l.tow.far, [`fern/${id}/ladung`]: l.tow.load });
    for (const s of ['limousine', 'flitzer', 'kombi', 'forst']) parts[`fern/auto/${s}`] = carLook(`auto/${s}/ski/1`).far;
    this.depot = new Depot(parts, 2400);
    this.group.add(this.depot.mesh);
    this.rider = new Rider(this.depot, this.puffs);

    // Gemerkt wird nur die Stelle im Fahrplan: Der Zug selbst ist in jeder Welt ein anderer.
    this.units = w.rail.trains.map((t, n): Carrier => ({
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
      v: () => this.w.rail.trains[n]!.v, stand: () => stood(this.w.rail.trains[n]!), fill: () => 1, next: () => this.w.rail.next(this.w.rail.trains[n]!),
    }));
    w.ring.trains.forEach(({ v }, n) => {
      const kinds = v.cars.map((c) => c.kind), on = () => this.w.ring.trains[n]!, now = () => on().v;
      if (kinds.includes('boot')) return;
      this.units.push({
        id: v.id, name: v.name, cars: v.cars, looks: ring.looks?.[v.id] ?? dress(kinds as CarKind[]),
        at: (i, out) => void on().line.carPose(now(), i, out),
        rails: (d, out) => void on().line.path.at(now().s + v.len / 2 - d, out),
        v: () => now().v, stand: () => stood(now()), fill: (car) => ring.fill?.(this.w, v.id, car) ?? 1,
        next: () => ({ name: haltName(on().line.stopOf(now())?.place), dist: now().left }),
      });
    });
    this.buses = w.traffic.cars.filter((c) => c.kind === 'bus').map(({ id, name, body }): Carrier => {
      const now = () => this.w.traffic.cars[id]!;
      return {
        id: `fahrzeug:auto-${id}`, name, cars: [{ len: body, back: 0 }], looks: [roadLook(name, 'bus')],
        at: (_, out) => {
          this.w.traffic.pose(now(), out);
        },
        rails: (d, out) => void this.w.traffic.point(now(), Math.max(0, d), out),
        v: () => now().v, stand: () => now().tour?.timer ?? -1, fill: () => 1, next: () => busNext(now()), wait: () => now().tour?.stop.wait,
      };
    });
  }

  private find(id: string): Carrier | undefined {
    return this.units.find((u) => u.id === id) ?? this.buses.find((u) => u.id === id);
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
      this.parting = [];
    }
    this.w = w;
    this.ridden = null;
    if (this.mine && !this.mine.asked) {
      this.mine = null;
      this.hosts.clear();
    }
    this.board(w);
    if (camera) camera.getWorldPosition(this.cam);
    this.depot.begin();
    this.lamps.length = this.tracks.length = this.puffs.length = 0;
    r.time = w.time;
    r.dt = dt;
    r.night = 1 - smooth(0.12, 0.62, w.daylight * w.weather.clarity);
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
        const id = u.looks[i]!, look = LOOKS[id];
        u.at(i, o);
        this.seat(o, c.len);
        r.head = c.back + c.len / 2;
        r.seed = hash(i * 7.7 + u.id.length);
        r.fill = clamp(u.fill(i));
        const q = this.meter(`${u.id}/${i}`), g = this.grade(q, o, camera);
        r.dist = q.dist;
        r.folk = q.dist < FOLK;
        this.settle(u, i, look);
        const mine = this.mine?.unit === u && this.mine.car === i ? this.mine : null;
        r.fort = !mine && !dabei(o.x, o.y, o.z, c.len + ÜBER);
        if (mine) this.host(mine, look);
        this.show(id, look, g);
        // Wer selbst im Führerstand sitzt, sähe nur einen losen Arm.
        if (i === 0 && look.winke && g < 2 && !mine && ((this.winkt !== null && u.name === w.rail.trains[this.winkt]?.name) || gehupt(w, u.id) < WINKT)) r.put('gruß', r.body, look.winke.x, look.winke.y, look.winke.z, 0, 0, 0.42 + 0.34 * Math.sin(r.time * 7));
        if (mine) {
          this.leaveHost();
          this.company(mine, look, dt);
          if (r.folk) mine.fresh = false;
        }
        if (g === 2) {
          const load = `${id.replace('wagen', '')}/fern`;
          if (load in FAR_LOADS && r.fill > 0.03) r.put(load, r.body, 0, FAR_FLOOR, 0, 0, 0, 0, 1, 0.25 + 0.75 * r.fill, 1);
        }
        for (const p of look.pools) {
          const l = imFreien(o.x + o.dx * p.z, o.z + o.dz * p.z, p.r);
          if (l) this.light(l.x, l.z, l.r, p.power * l.k, p.kind);
        }
      });
    }

    r.rails = null;
    r.fort = false;
    this.gifts(w);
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
      this.rise(p.id);
      const others = [...this.seated].filter(([, s]) => s.unit === unit), b = unit && berth(unit, w, p, (q) => (this.mine?.unit === unit && this.mine.car === q.car && this.mine.seat === q.seat) || p !== eilig && others.some(([, s]) => s.car === q.car && s.seat === q.seat));
      if (!b) continue;
      // Wer zusteigt, setzt sich dem Betrachter gegenüber, wenn dort kein Bewohner sitzt.
      const { mine } = this;
      if (mine?.unit === unit && mine.facing >= 0 && p !== eilig && !others.some(([, s]) => s.car === mine.car && s.seat === mine.facing)) Object.assign(b, { car: mine.car, seat: mine.facing });
      for (const [id, s] of others) if (s.car === b.car && s.seat === b.seat) this.rise(id);
      this.seated.set(p.id, { ...b, unit, figure: { x: 0, y: 0, z: 0, heading: 0, phase: p.phase, size: p.size, coat: p.coat, hat: p.hat, name: p.name, kind: p.kind, pose: 'sitz', hold: '', carry: false, alpha: 0 } });
    }
    this.riders.length = 0;
    this.parting = this.parting.filter((s) => s.figure.alpha > 0);
    // Freut er sich, sieht man es am Fenster.
    const er = this.seated.get(eilig.id)?.figure;
    if (er) Object.assign(er, { mood: eilig.mood, gruss: eilig.gruss });
    // Hat das Fahrzeug gehupt, winkt mit, wer darin sitzt.
    for (const [id, s] of this.seated) {
      const winkt = WINKT - gehupt(w, s.unit.id);
      if (winkt > 0) s.figure.gruss = winkt;
      else if (id !== eilig.id) delete s.figure.gruss;
    }
    for (const s of [...this.seated.values(), ...this.parting]) this.riders.push(s.figure);
  }
  /** Der eigene Wagen: Innenraum statt Attrappe, Figuren statt Puppen, und niemand auf dem eigenen Platz */
  private rise(id: number): void {
    const s = this.seated.get(id), { mine } = this;
    this.seated.delete(id);
    if (s && mine?.unit === s.unit && mine.car === s.car) this.parting.push(s);
  }
  private host(mine: Mine, { cabin, seats }: Look): void {
    const r = this.rider;
    mine.asked = false;
    this.coach.copy(r.body);
    r.ridden = true;
    r.taken.add(mine.seat);
    // Sitzt niemand gegenüber, bleibt der Platz davor frei, sonst sähe man nur einen Hinterkopf.
    if (mine.facing < 0) r.taken.add(ahead(seats!.at, mine.seat));
    r.hides = cabin?.hides ?? [];
    for (const c of this.hosts.values()) c.here = false;
    r.host = (name, x, _, z, ry) => {
      const key = `${name}/${x}/${z}`;
      let c = this.hosts.get(key);
      // Wer später kommt, kommt durch die Tür.
      if (!c) this.hosts.set(key, (c = commute(Number(name.slice(5)), key, [x, z, ry], mine.fresh)));
      Object.assign(c, { here: true, turn: ry });
    };
    this.ridden = { frame: this.coach, cabin, folk: this.crowd, stop: stopOf(mine.unit) };
  }
  private leaveHost(): void {
    Object.assign(this.rider, { ridden: false, hides: [], host: null });
  }
  /** Wer im eigenen Wagen sitzt, kommt und geht; alle zusammen stehen auch im Spiegelbild. */
  private company(mine: Mine, { seats, cabin }: Look, dt: number): void {
    const { body } = this.rider, e = body.elements, course = Math.atan2(e[8]!, e[10]!), [mx, mz, turn] = seats!.at[mine.seat]!, eye = { x: mx - Math.sign(mx) * GAZE.aisle, z: mz - Math.cos(turn) * GAZE.back }, { time } = this.w;
    const put = (f: Folk, x: number, z: number, ry: number): void => {
      const y = hoch(seats!.y, f);
      P.set(x, y, z).applyMatrix4(body);
      Object.assign(f, { x: P.x, y: P.y, z: P.z, heading: course + ry });
      this.crowd.push(face(f, x, y, z));
    };
    // Man selbst spiegelt sich auch: ein Kind mit roter Mütze.
    this.crowd.splice(0, Infinity, { ...eye, y: aufSitz(seats!.y, 0.92), size: 0.92, coat: 0x2f6fa3, hat: 0xb5342f });
    for (const s of this.seated.values()) if (s.unit === mine.unit && s.car === mine.car) {
      const [x, z, ry] = seats!.at[s.seat]!;
      if (s.seat === mine.facing) put(s.figure, abgerückt(x), z, livelier(s.figure, [x, z, ry], eye, time));
      else this.crowd.push(face(s.figure, abgerückt(x), hoch(seats!.y, s.figure), z));
    }
    for (const [key, c] of this.hosts) {
      const at = c.walk(dt, cabin!.doors, -Math.sign(mx) * LANE, eye);
      if (!at) {
        this.hosts.delete(key);
        continue;
      }
      const [x, z] = c.seat, [fx, fz] = seats!.at[mine.facing] ?? [NaN, NaN];
      if (at.ry === null) put(c.figure, abgerückt(x), z, x === fx && z === fz ? livelier(c.figure, c.seat, eye, time) : c.turn);
      else put(c.figure, at.x, at.z, at.ry);
      this.riders.push(c.figure);
    }
  }
  /** Zeigt im nächsten Bild den Wagen, in dem Herr Eilig sitzt, von innen. Zu `besideWindow`, je Bild rufen. */
  beside(): void {
    const s = this.seated.get(this.w.people.eilig.id), at = s && LOOKS[s.unit.looks[s.car]!];
    if (!s || !at?.cabin) return;
    if (this.mine?.unit !== s.unit || this.mine.facing !== s.seat) this.mine = { unit: s.unit, car: s.car, seat: across(at.seats!.at, s.seat), facing: s.seat, changed: false, asked: true, at: -1, over: 0, across: false, next: Infinity, fresh: true };
    else this.mine.at = this.w.time;
    this.mine!.asked = true;
  }
  /** Gibt es in diesem Zug Fensterplätze? Sonst fährt man im Führerstand mit. */
  seats(id: string): boolean {
    return !!this.find(id)?.looks.some((l) => LOOKS[l].cabin);
  }
  /**
   * Augenpunkt eines Fahrgasts, oder null, wenn dieser Zug keinen eingerichteten Wagen hat. Je Bild fragen, solange man mitfährt.
   * Wer einsteigt, setzt sich auf die Seite, auf der mehr zu sehen ist, möglichst einem Bewohner gegenüber.
   */
  passenger(id: string, out: Eye, sight: Sight): Eye | null {
    const u = this.find(id), car = u ? u.looks.findIndex((l) => LOOKS[l].cabin) : -1;
    // Der Bus macht nach der Runde Pause, dann ist Endstation.
    if (!u || car < 0 || !u.next()) return null;
    const { cabin, seats } = LOOKS[u.looks[car]!], at = seats!.at, o = this.o, { time } = this.w;
    u.at(car, o);
    this.seat(o, u.cars[car]!.len);
    const course = Math.atan2(o.dx, o.dz), view = (side: number): number => outlook(this.w, o, course, side, seats!.y + GAZE.up);
    if (this.mine?.unit !== u || this.mine.changed !== sight.across) {
      const last = this.mine?.unit === u ? this.mine : null;
      this.hosts.clear();
      const there = [...this.seated].filter(([, s]) => s.unit === u && s.car === car), taken = new Set(there.map(([, s]) => s.seat)), free = cabin!.best.filter((s) => !taken.has(s) && (!last || Math.sign(at[s]![0]) !== Math.sign(at[last.seat]![0]))), rank = new Map([-1, 1].map((s) => [s, view(s)]));
      const worth = (s: number) => rank.get(Math.sign(at[s]![0]))! + (taken.has(across(at, s)) ? 0.5 : 0);
      const seat = free.reduce((a, b) => (worth(b) > worth(a) + 0.01 ? b : a), free[0] ?? cabin!.best[0]!), facing = across(at, seat);
      this.mine = { unit: u, car, seat, facing, changed: sight.across, asked: true, at: -1, over: 0, across: false, next: time + 6, fresh: true };
      // Beim Einsteigen wechselt ohnehin das Bild, da rückt ein Bewohner unbemerkt herüber.
      const guest = facing < 0 || taken.has(facing) ? undefined : there.find(([id]) => id !== this.w.people.eilig.id);
      if (guest) this.seated.set(guest[0], { ...guest[1], seat: facing });
    }
    const m = this.mine, [x, z, ry] = at[m.seat]!, s = Math.sign(x), f = Math.cos(ry);
    m.asked = true;
    // Verdeckt draußen eine Schneewehe alles, schaut man von selbst eine Weile über den Gang.
    if (time > m.next && !sight.turned) {
      const here = view(s), there = view(-s);
      m.across = !sight.calm && here < 0.35 && there > here + 0.4;
      m.next = time + (m.across ? 5 : 2);
    }
    m.over = damp(m.over, m.across ? 1 : 0, 1.1, m.at < 0 || sight.turned ? 0 : clamp(time - m.at, 0, 0.1));
    m.at = time;
    P.set(x - s * GAZE.aisle, seats!.y + GAZE.up, z - f * GAZE.back).applyMatrix4(this.rider.body);
    const turn = m.facing < 0 ? GAZE.ahead : sight.tall ? GAZE.tall : GAZE.wide;
    this.halt(u, car, out);
    if (cabin!.knöpfe) {
      out.knöpfe = cabin!.knöpfe.map((k) => new THREE.Vector3(...k).applyMatrix4(this.rider.body));
      // Schräg vor einem an der eigenen Wand; hochkant liegt der nächste schon am Bildrand.
      const vorn = cabin!.knöpfe.map(([kx, , kz], i) => ({ i, weit: Math.sign(kx) === s ? (kz - z) * f : -1 })).filter((k) => k.weit > 0.1).sort((a, b) => a.weit - b.weit), k = (sight.tall && vorn[1]) || vorn[0];
      if (k) out.ziel = out.knöpfe[k.i]!;
    }
    return Object.assign(out, { x: P.x, y: P.y, z: P.z, heading: course + ry + s * f * (turn - m.over * turn * 2), pitch: 0, seated: true, way: this.meter(u.id).way, look: GAZE.look });
  }
  /** Setzt die Bewohner dieses Wagens auf ihre Plätze. */
  private settle(u: Carrier, car: number, look: Look): void {
    const { taken, body, folk, dt } = this.rider, { mine } = this, slow = mine?.unit === u && mine.car === car && !mine.fresh;
    taken.clear();
    for (const s of this.seated.values()) if (s.unit === u && s.car === car) taken.add(s.seat);
    for (const s of [...this.seated.values(), ...this.parting]) {
      if (s.unit !== u || s.car !== car) continue;
      const { at, y } = look.seats!, [x, z, ry] = at[s.seat]!, going = this.parting.includes(s), sits = (seat: Seat): boolean => seat[0] === x && seat[1] === z;
      // Im eigenen Wagen wartet man, bis der Platz wirklich frei ist.
      const busy = !going && ([...this.hosts.values()].some((c) => c.sits && sits(c.seat)) || this.parting.some((q) => q.unit === u && q.car === car && q.seat === s.seat)), alpha = going || busy ? 0 : 1, e = body.elements, aside = (Math.sign(x) * Math.PI) / 2 - ry;
      P.set(x, hoch(y, s.figure), z).applyMatrix4(body);
      Object.assign(s.figure, { x: P.x, y: P.y, z: P.z, alpha: !folk ? 0 : slow ? s.figure.alpha + clamp(alpha - s.figure.alpha, -dt / BLEND, dt / BLEND) : alpha, heading: Math.atan2(e[8]!, e[10]!) + ry + clamp(Math.atan2(Math.sin(aside), Math.cos(aside)), -TURN, TURN) });
    }
  }
  /** Päckchen und Wunschzettel des Kurzen Freitags außerhalb seines Wagens */
  private gifts(w: World): void {
    const { gaben } = w.ring;
    if (!gaben) return;
    const put = (name: string, at: THREE.Matrix4, color?: THREE.Color) => this.depot.put(name, at, 1, color), near = (x: number, z: number) => Math.hypot(this.cam.x - x, this.cam.z - z) < MID;
    for (const g of gaben.list) {
      const [x, y, z] = gaben.at(g);
      if (!near(x, z)) continue;
      const m = mat(GIFT, x, y, z, 0, g.who ? g.who.heading : g.n + Math.min(1, g.t) * 2, 0, g.who ? 1 - 0.35 * Math.min(1, g.t) : g.kind === 'sack' ? smooth(SACK, SACK - 1, g.t) : 1);
      if (g.kind === 'päckchen') showGift(put, g.n, m);
      else put(`freitag/${g.kind}`, m);
    }
    if (near(stock(0)[0], stock(0)[2])) for (let n = 0; n < gaben.stock; n++) {
      const [x, y, z] = stock(n);
      showGift(put, n, mat(GIFT, x, y, z, 0, (hash(n) - 0.5) * 0.3, 0, smooth(0, 0.02, gaben.stock - n)));
    }
  }
  /** Feine Fassung oder die einteilige; Letztere lässt den Dampf stehen, damit der Zug auch von fern raucht. */
  private show(far: string, look: Look, grade: number, color?: THREE.Color): void {
    const r = this.rider;
    r.level = grade === 0 ? 0 : 1;
    if (grade === 2) {
      r.silent = false;
      r.put(`fern/${far}`, r.body, 0, 0, 0, 0, 0, 0, 1, 1, 1, color);
      if (look.tow) {
        const at = r.track(look.tow.z);
        r.put(`fern/${far}/anhänger`, at);
        if (r.fill > 0.3) r.put(`fern/${far}/ladung`, at);
      }
      r.silent = true;
    }
    look.show(r);
    r.silent = false;
  }

  private road(w: World, c: Vehicle, dt: number, camera: THREE.Camera | undefined, cover: number): void {
    const r = this.rider, o = this.o, m = this.meter(`fahrzeug:auto-${c.id}`), kind = c.kind as RoadKind;
    w.traffic.pose(c, o);
    const step = m.move(o), yaw = Math.atan2(o.dx, o.dz);
    // Einschlag aus der Krümmung der gefahrenen Bahn (Einspurmodell)
    if (step > 0.004 && !Number.isNaN(m.yaw)) {
      const turn = Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw));
      m.steer = damp(m.steer, clamp(Math.atan((turn / step) * 0.64 * c.body), -0.6, 0.6), 9, dt);
    }
    m.yaw = yaw;
    const a = this.deed(w, c), stand = c.tour?.timer ?? -1;
    // Vier Sekunden nach dem Halt sitzen andere Leute da, wie im Zug.
    if (stand < 0) m.counted = false;
    else if (stand > 4 && !m.counted) {
      m.counted = true;
      m.tour++;
    }
    m.open = damp(m.open, a.open, 3, dt);
    m.work = damp(m.work, a.work, 1.4, dt);
    // Wer steht, schneit ein; wer fährt, behält eine dünne Mütze.
    m.snow = damp(m.snow, cover * (c.parked ? 1 : 0.55), c.parked ? 0.05 : 0.6, dt);
    Object.assign(r, { v: c.v, way: m.way, before: m.last, light: c.light, brake: c.braking ? 1 : 0, open: m.open, work: m.work, steer: m.steer, tour: m.tour, hue: c.hue, snow: m.snow, seed: hash(c.id * 3.3), fill: a.fill, rails: (d: number, out: Spot) => void w.traffic.point(c, Math.max(0, d), out), head: c.body / 2 });
    // Wer hupt, hüpft zweimal und blinkt. Bei ruhiger Bewegung blinkt er nur.
    const seit = gehupt(w, `fahrzeug:auto-${c.id}`);
    if (seit < 0.9) {
      if (!this.ruhig) o.y += Math.abs(Math.sin((seit / 0.45) * Math.PI)) * 0.22 * (1 - seit / 0.9);
      r.light = r.brake = seit % 0.45 < 0.25 ? 1 : 0;
    }
    this.seat(o, c.body);
    const cast = kind === 'pkw' || kind === 'kombi' ? castOf(c.name, kind, c.id) : null, own = roadLook(c.name, kind), look: Look = cast ? carLook(cast) : ROAD[own];
    const g = this.grade(m, o, camera);
    r.dist = m.dist;
    r.folk = m.dist < FOLK;
    const mine = kind === 'bus' && this.mine?.unit.id === `fahrzeug:auto-${c.id}` ? this.mine : null;
    r.fort = !mine && !dabei(o.x, o.y, o.z, c.body * 2 + ÜBER);
    if (mine) {
      r.taken.clear();
      this.host(mine, look);
    }
    this.show(cast ? `auto/${cast.split('/')[1]}` : own, look, g, paintOf(kind, c.hue));
    if (mine) {
      this.leaveHost();
      this.company(mine, look, dt);
      if (r.folk) mine.fresh = false;
      r.taken.clear();
    }

    const F = c.body / 2;
    if (c.light > 0.02) {
      // Draußen steht keine Laterne: Fernlicht, weit über den Schnee
      if (c.lane.land) this.light(o.x + o.dx * (F + 7), o.z + o.dz * (F + 7), 5.4, 0.7 * c.light, 'vorn');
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
    const u = this.find(id), e = u && LOOKS[u.looks[0]!].eye;
    if (!u || !e || !u.next()) return null;
    const o = this.o;
    u.at(0, o);
    this.seat(o, u.cars[0]!.len);
    P.set(e.x, e.y, e.z).applyMatrix4(this.rider.body);
    Object.assign(out, { x: P.x, y: P.y, z: P.z, heading: Math.atan2(o.dx, o.dz), pitch: Math.atan(o.dy), seated: false });
    this.halt(u, 0, out);
    return out;
  }
  /** Nächster Halt und, solange der Zug steht, der Platz auf dem Bahnsteig vor der Tür: in Kinderhöhe, mit Blick auf den Wagen */
  private halt(u: Carrier, car: number, out: Eye): void {
    const stop = stopOf(u);
    if (stop) out.stop = stop;
    delete out.after;
    if (!stop?.here) return;
    const o = this.o;
    u.at(car, o);
    // Ausgestiegen wird, wo die Leute warten: am nächsten Wegpunkt, der auf Gleishöhe neben dem Wagen liegt.
    const wait = u.wait?.();
    let best: { readonly x: number; readonly z: number } | null = wait ? { x: wait[0], z: wait[1] } : null, near = 11;
    if (!best) for (const n of walk) {
      const d = Math.hypot(n.x - o.x, n.z - o.z), beside = Math.abs((n.x - o.x) * o.dz - (n.z - o.z) * o.dx);
      if (d < near && beside > 1.9 && Math.abs(floorAt(n.x, n.z) - o.y) < 1.6) best = n, near = d;
    }
    // An der Haltestelle steht man vor dem Wartehäuschen, nicht dahinter. Ohne festen Boden bleibt die Kamera, wo sie den Zug begleitete.
    if (!best) return;
    const side = Math.sign((best.x - o.x) * o.dz - (best.z - o.z) * o.dx), { yaw, on } = wait ? BUSHALT : FREI[stop.name] ?? { yaw: 0.5, on: 0 }, x = o.x + o.dz * side * 1.15 + o.dx * on, z = o.z - o.dx * side * 1.15 + o.dz * on;
    out.after = { x, y: floorAt(best.x, best.z) + 0.75, z, yaw: Math.atan2(o.dz * side, -o.dx * side) + yaw, pitch: 0.06, dist: 4 };
  }
  /** Räder und Stöße für den Klang: gefahrener Weg des Zugs */
  way(id: string): number {
    return this.meters.get(id)?.way ?? 0;
  }
}
const P = new THREE.Vector3(), GIFT = new THREE.Matrix4();

/** Halte des Rings heißen wie ihr Ort; der Kurze Freitag fährt außerdem in die Fabrik. */
const haltName = (place: string | undefined): string => ringStops.find((s) => `ort:${s.name.toLowerCase()}` === place)?.name ?? 'Geschenkefabrik';
/** Blick auf den Wagen nach dem Aussteigen: gedreht gegen die Senkrechte und so weit in Fahrtrichtung verschoben. Eigene Werte haben Halte, an denen sonst Pfosten, Schranke oder Kran davorstehen. */
const BUSHALT = { yaw: 0.5, on: 0.8 }, FREI: Readonly<Record<string, typeof BUSHALT>> = { Kragenknopf: { yaw: -0.5, on: 0 }, Masche: { yaw: -0.5, on: 0 }, Oberputz: { yaw: -0.5, on: 0.9 } };
/** So weit vor dem Halt kommt die Ansage. */
const CALL = 38;
const stopOf = (u: Carrier): Stop | undefined => { const n = u.next(), here = u.stand() >= 0; return n ? { name: n.name, here, near: !here && n.dist < CALL, ruf: n.ruf ?? false } : undefined; };
function busNext({ tour, lane, s, route }: Vehicle): ReturnType<Carrier['next']> {
  return tour && { name: tour.stop.name, ruf: !!tour.ruf, dist: [lane, ...route.slice(0, -1)].reduce((d, l) => d + (route.length ? l.path.len : 0), -s) + tour.stop.s };
}
export type Deed = { readonly open: number; readonly work: number; readonly fill: number };
/** Was ein Fahrzeug gerade tut, abgelesen an der Simulation */
export function deedOf(w: World, c: Vehicle): Deed {
  if (c.kind === 'lieferwagen') {
    const loads = w.parcels.list.some((p) => p.state === 'wagen' && p.carrier === c.id && p.t < 1), out = !c.parked && c.v < 0.05 && !!w.people.couriers[c.id]?.visible;
    const stowed = w.parcels.list.filter((p) => p.state === 'wagen' && p.carrier === c.id && p.t >= 1).length;
    return { open: c.note.startsWith('lädt') || loads || out ? 1 : 0, work: 0, fill: Math.min(1, stowed / CARGO.length) };
  }
  if (c.tour) return { open: c.tour.timer > 0.8 && c.tour.timer < BUS_DWELL - 1.8 ? 1 : 0, work: 0, fill: 1 };
  if (c.kind === 'elektro') return { open: 0, work: w.power.working >= 0 ? 1 : 0, fill: 1 };
  return { open: 0, work: c.work ? 1 : 0, fill: c.fill };
}
