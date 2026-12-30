import { clamp, makeRng } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { houses, type House } from '../world/layout.ts';
import type { Train } from './rail.ts';
import { YARD, nearestStop, type Vehicle } from './traffic.ts';
import { townHouses } from './homes.ts';
import { LADUNG, amMarkt, hatKamin, stapelplatz } from './weihnachtsmann.ts';
import type { World } from './world.ts';
import { LIFT, LIFT_TOP, type ToyKind } from './workshop.ts';

/** `beiseite`: neben der Rampe für den Weihnachtsmann zurückgelegt, `schlitten`: von ihm übernommen */
export type ParcelState = 'werk' | 'band' | 'beiseite' | 'schlitten' | 'waggon' | 'halle' | 'wagen' | 'talstation' | 'getragen' | 'haustür' | 'drinnen';
export type Parcel = { id: number; house: number; state: ParcelState; slot: number; belt: number; carrier: number; from: [number, number, number] | null; t: number; hue: number; size: number; age: number;
  /** Was drinsteckt und wo es in der Fabrik gerade ist: Abschnitt, Weg darauf, Fortschritt an der Station (0…1) */
  kind: ToyKind; leg: number; d: number; u: number;
  /** Runde, für die das Päckchen bestimmt ist; Vorproduktion wartet in der Halle */
  round: number;
  /** false: in Zeitung gewickelt */
  paper: boolean;
  /** false: Paketschnur statt Schleife */
  ribbon: boolean;
  /** Die erste Schleife misslingt */
  oops: boolean;
  /** Bestellung eines Kindes am Wunschrad oder „Päckchenreise“ */
  bestellt?: true };
export type V3 = [number, number, number];

/** Weg des Förderbands: oben am Aufzug → Stollen → Laderampe. */
const BELT: V3[] = [[LIFT[0], LIFT_TOP, LIFT[1]], [LIFT[0], LIFT_TOP, 56.1], [-72.5, LIFT_TOP, 56.1]];
const beltCum = [0];
for (let i = 1; i < BELT.length; i++) beltCum.push(beltCum[i - 1]! + Math.hypot(...BELT[i]!.map((v, k) => v - BELT[i - 1]![k]!)));
export const BELT_LEN = beltCum[beltCum.length - 1]!;
const RAMP_START = beltCum[1]!;
export function beltAt(d: number): V3 {
  let i = 1;
  while (i < BELT.length - 1 && beltCum[i]! < d) i++;
  const t = clamp((d - beltCum[i - 1]!) / (beltCum[i]! - beltCum[i - 1]!));
  return BELT[i]!.map((v, k) => BELT[i - 1]![k]! + (v - BELT[i - 1]![k]!) * t) as V3;
}
/** Was am ersten Tag bereitliegt */
const FARBE = [0.02, 0.36, 0.13], SORTE: readonly ToyKind[] = ['pferd', 'bahn', 'teddy'];
const HALL_SLOTS = 20;
export const hallSlot = (i: number): V3 => [-3 - Math.floor(i / 2) * 1.5, 1.02, 54.9 + (i % 2) * 1.1];
const CAPACITY = 12;
/** So viele Päckchen liegen für den Weihnachtsmann bereit. */
const VORRAT = 3;
/** Bestellte bringt die Post: „Päckchenreise“ begleitet sie über Zug und Haustür. Sonst dürfte er sie auch bringen. */
const darfFliegen = (p: Parcel): boolean => !p.bestellt && hatKamin(p.house);
/** Empfänger: alles in der Stadt, was eine Straße vor der Tür hat. */
export const receivers: readonly House[] = townHouses.filter((h) => h.role !== 'chalet');

/** Das Bergdorf hat keine Straße: Päckchen kommen mit dem Wagen zur Talstation und mit der Seilbahn hinauf. Sie zählen nicht zur Runde. */
const chalets: readonly House[] = townHouses.filter((h) => h.role === 'chalet');
const STATION = { x: 58, z: 3.25, ry: 0, y: 0, door: [58, 3.25] as [number, number], name: 'Talstation' };
const place = (p: Parcel) => (chalets.some((h) => h.id === p.house) ? STATION : houses[p.house]!);

export class Parcels {
  readonly w: World;
  list: Parcel[] = [];
  /** Haus → Paket angekommen, der Baum im Fenster leuchtet */
  delivered = new Set<number>();
  produced = 0;
  total = 0;
  beltSpeed = 0;
  round = 1;
  /** Häuser, deren Wunsch in dieser Runde noch nicht in der Fabrik ist */
  wishes: number[] = [];
  /** Vorproduktion für die nächste Runde, sobald alle Wünsche dieser Runde unterwegs sind */
  private early: number[] = [];
  private earlyRound = 0;
  private hop = 0;
  /** Häuser, denen er schon das Päckchen der nächsten Runde gebracht hat */
  private voraus = new Set<number>();
  private rng = makeRng(2412);
  private nextId = 1;
  /** Häuser im Bergdorf, wer am längsten wartet zuerst */
  private readonly post = chalets.map((h) => h.id);

  constructor(w: World) {
    this.w = w;
    this.newRound();
    this.bereitlegen(VORRAT);
  }

  newRound(): void {
    this.delivered = this.voraus;
    this.voraus = new Set();
    this.round = this.earlyRound ? this.round + 1 : this.round;
    this.earlyRound = this.round;
    this.early = [];
    this.wishes = this.shuffled(receivers.map((h) => h.id).filter((id) => !this.delivered.has(id) && !this.list.some((p) => p.house === id)));
  }
  /** Bergpost: Jedes achte Päckchen geht ins Bergdorf, reihum, solange dort nicht schon eines unterwegs ist. So hat Mesner Xaver fast jeden Tag etwas zu tragen. */
  private mail(): number | undefined {
    if ((this.produced + 5) % 8) return undefined;
    const i = this.post.findIndex((id) => !this.list.some((p) => p.house === id));
    if (i < 0) return undefined;
    const [id] = this.post.splice(i, 1);
    this.post.push(id!);
    return id;
  }
  private shuffled(ids: number[]): number[] {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = this.rng.int(i + 1);
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
    return ids;
  }
  /** Fertige Päckchen zwischen Fabrik und Lieferwagen */
  get stock(): number {
    return this.count('band') + this.count('waggon') + this.count('halle');
  }
  /** Wünsche der nächsten Runde */
  private vorab(): number[] {
    if (this.earlyRound === this.round) {
      this.earlyRound = this.round + 1;
      this.early = this.shuffled(receivers.map((h) => h.id));
    }
    return this.early;
  }
  /** Ein Wunsch trifft in der Fabrik ein. */
  order(kind: ToyKind, hue: number, oops: boolean): boolean {
    let house = this.mail() ?? this.wishes.pop(), round = this.round;
    if (house === undefined) {
      house = this.vorab().pop();
      round = this.earlyRound;
    }
    if (house === undefined) return false;
    this.list.push({ id: this.nextId++, house, state: 'werk', slot: 0, belt: 0, carrier: -1, from: null, t: 1, hue, size: 0.9, age: 0, kind, leg: 0, d: 0, u: 0, round, paper: true, ribbon: true, oops });
    this.produced++;
    return true;
  }
  /**
   * Der Wunsch eines Kindes: kommt sofort und geht unterwegs vor. Er bekommt ein Haus nah am Markt, damit man ihn findet.
   * null, solange der Weg in die Fabrik gerade besetzt ist oder zu jedem Haus schon etwas unterwegs ist.
   */
  wish(kind: ToyKind, hue: number, leg: number): Parcel | null {
    if (this.list.some((p) => p.state === 'werk' && p.leg === leg)) return null;
    const free = receivers.filter((h) => !this.list.some((p) => p.house === h.id)), open = free.filter((h) => this.wishes.includes(h.id));
    const near = (open.length ? open : free).slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 6), h = near[this.nextId % near.length];
    if (!h) return null;
    this.wishes = this.wishes.filter((id) => id !== h.id);
    this.early = this.early.filter((id) => id !== h.id);
    const p: Parcel = { id: this.nextId++, house: h.id, state: 'werk', slot: 0, belt: 0, carrier: -1, from: null, t: 1, hue, size: 0.9, age: 0, kind, leg, d: 0, u: 0, round: this.round, paper: true, ribbon: true, oops: false, bestellt: true };
    this.list.push(p);
    this.produced++;
    return p;
  }
  /** Das Geschenk eines Kindes geht vor, zuerst das, in dem es gerade reist. */
  private mine(l: readonly Parcel[]): Parcel | undefined {
    const { gift, reist } = this.w.workshop.wunsch;
    return l.find((p) => p === reist) ?? l.find((p) => p === gift);
  }
  /** Nachmittags füllt die Vorproduktion Halle und Zug bis zum nächsten Morgen. Dann tauscht das Geschenk eines Kindes seinen Platz mit einem, das noch warten kann. */
  private tauschen(p: Parcel, state: ParcelState): void {
    const q = this.list.find((o) => o.state === state && o.t >= 1 && !this.w.workshop.wunsch.eigen(o));
    if (!q) return;
    const { slot, carrier } = q, von = p.state, { belt } = p, platz = p.slot, wagen = p.carrier;
    this.move(q, von, platz, wagen);
    q.belt = belt;
    this.move(p, state, slot, carrier);
  }
  /** Stellt ein Päckchen gleich vor seine Haustür. Nur hinter dem Schleier: Es verschwindet, wo es war. Ist der Bote schon damit unterwegs, bringt er es selbst. */
  zustellen(p: Parcel): void {
    if (!this.list.includes(p) || p.state === 'getragen' || p.state === 'haustür') return;
    this.move(p, 'haustür', 0);
    p.from = null;
    p.t = 1;
    // Es steht schon einen Augenblick da, gleich geht die Tür auf.
    p.age = 2.5;
  }
  /** Übergabe vom Aufzug aufs Förderband; false, solange dort kein Platz ist. */
  toBelt(p: Parcel): boolean {
    if (this.list.some((q) => q.state === 'band' && q.belt < 1.15)) return false;
    p.state = 'band';
    p.belt = 0;
    p.age = 0;
    return true;
  }
  restore(ids: number[]): void {
    for (const id of ids) if (receivers.some((h) => h.id === id)) this.delivered.add(id);
    this.wishes = this.wishes.filter((id) => !this.delivered.has(id));
    // Was für ihn bereitlag, gilt noch, außer das Haus hat sein Päckchen schon.
    this.list = this.list.filter((p) => p.state !== 'beiseite' || !this.delivered.has(p.house));
    this.bereitlegen(VORRAT);
  }
  /** Füllt den Stapel neben der Rampe auf: zu Beginn, sonst flöge er am ersten Abend mit leerem Sack, und wenn nachts ein Kind mitfliegt. */
  bereitlegen(anzahl: number): void {
    for (let n = this.count('beiseite'); n < anzahl; n++) {
      const markt = !this.list.some((p) => p.state === 'beiseite' && amMarkt(p.house)), wunsch = this.wishes.find((id) => hatKamin(id) && (!markt || amMarkt(id))) ?? this.wishes.find(hatKamin);
      // Hat jeder schon etwas, ist es für die nächste Runde.
      const vorab = wunsch === undefined, house = wunsch ?? this.vorab().find((id) => hatKamin(id) && !this.list.some((p) => p.house === id));
      if (house === undefined) return;
      if (vorab) this.early = this.early.filter((id) => id !== house);
      else this.wishes = this.wishes.filter((id) => id !== house);
      const id = this.nextId++;
      this.list.push({ id, house, state: 'beiseite', slot: this.slotFree('beiseite', LADUNG), belt: 0, carrier: -1, from: null, t: 1, hue: FARBE[n % FARBE.length]!, size: 0.9, age: 0, kind: SORTE[n % SORTE.length]!, leg: 0, d: 0, u: 0, round: vorab ? this.earlyRound : this.round, paper: true, ribbon: true, oops: false });
      this.produced++;
    }
  }
  /** Vom Ende des Bands auf den Stapel für den Weihnachtsmann. Eines soll am Markt wohnen, dort schauen abends alle hin. */
  private zurücklegen(): void {
    const { fahrt, t } = this.w.weihnachtsmann;
    // Nicht, solange er lädt. Gleich danach schon: Der rote Knopf soll auch nachts etwas finden.
    if (!this.w.events.auto || this.count('beiseite') >= VORRAT || (fahrt && t < fahrt.laden.bis)) return;
    const l = this.reif().filter(darfFliegen), p = l.find((q) => amMarkt(q.house)) ?? l[0];
    if (!p || (!amMarkt(p.house) && this.count('beiseite') === VORRAT - 1 && !this.list.some((q) => q.state === 'beiseite' && amMarkt(q.house)))) return;
    this.move(p, 'beiseite', this.slotFree('beiseite', LADUNG));
  }
  private reif(): Parcel[] {
    return this.list.filter((p) => p.state === 'band' && p.belt > RAMP_START + 1.5).sort((a, b) => b.belt - a.belt);
  }
  /** Seine Ladung: der Stapel, dazu was gerade am Band wartet. Ab jetzt gehört sie ihm. */
  abholen(): Parcel[] {
    for (const p of this.reif().filter(darfFliegen)) {
      const slot = this.slotFree('beiseite', LADUNG);
      if (slot < 0) break;
      this.move(p, 'beiseite', slot);
    }
    return this.list.filter((p) => p.state === 'beiseite');
  }
  /** Durch den Schornstein gebracht. Vorproduktion zählt für die nächste Runde. */
  gebracht(p: Parcel): void {
    this.list = this.list.filter((q) => q !== p);
    // Liegt das Päckchen dieser Runde noch in Fabrik oder Halle, tauschen beide: Der Baum soll gleich angehen, das andere wartet auf die nächste.
    const q = p.round > this.round && this.list.find((o) => o.house === p.house && o.round <= this.round && !o.bestellt && ['werk', 'band', 'waggon', 'halle'].includes(o.state));
    if (q) [p.round, q.round] = [q.round, p.round];
    const set = p.round > this.round ? this.voraus : this.delivered;
    if (set.has(p.house)) return;
    set.add(p.house);
    this.total++;
    this.w.emit('geliefert', p.house);
  }
  get complete(): boolean {
    return this.delivered.size >= receivers.length;
  }
  /** Bergpost: wie viele Päckchen an der Talstation liegen */
  get waiting(): number {
    return this.list.reduce((n, p) => n + (p.state === 'talstation' && p.t >= 1 ? 1 : 0), 0);
  }
  /** Bergpost: nimmt eines mit, bei vollem Lager zwei, und nennt ihre Häuser. Der Rest bleibt für morgen, so kommt fast jeden Tag etwas oben an. */
  pick(carrier: number): number[] {
    const l = this.list.filter((p) => p.state === 'talstation' && p.t >= 1).slice(0, this.waiting > 2 ? 2 : 1);
    l.forEach((p, i) => this.move(p, 'getragen', i, carrier));
    return l.map((p) => p.house);
  }
  /** Bergpost: legt das Päckchen für dieses Haus vor die Tür. */
  drop(house: number): void {
    const p = this.list.find((q) => q.house === house && q.state === 'getragen');
    if (p) this.move(p, 'haustür', 0);
    for (const q of this.list) if (p && q.state === 'getragen' && q.carrier === p.carrier) q.slot = 0;
  }
  /** Bergpost: Wer unterwegs aufgibt, lässt alles an der Talstation. */
  giveBack(carrier: number): void {
    for (const p of this.list) if (p.state === 'getragen' && p.carrier === carrier) this.move(p, 'talstation', this.slotFree('talstation', 12));
  }

  count(s: ParcelState): number {
    return this.list.reduce((n, p) => n + (p.state === s ? 1 : 0), 0);
  }

  belt(dt: number): void {
    let max = BELT_LEN;
    let moving = 0;
    for (const p of this.list.filter((q) => q.state === 'band').sort((a, b) => b.belt - a.belt)) {
      const n = Math.max(p.belt, Math.min(max, p.belt + 1.5 * dt));
      if (n > p.belt + 1e-4) moving = 1;
      p.belt = n;
      max = n - 1.15;
    }
    this.beltSpeed += (Math.max(moving, this.w.workshop.running) - this.beltSpeed) * Math.min(1, dt * 3);
  }
  step(dt: number): void {
    this.belt(dt);
    this.zurücklegen();
    for (const p of this.list) {
      if (p.t < 1) p.t = Math.min(1, p.t + dt / 0.8);
      p.age += dt;
    }
    this.list = this.list.filter((p) => {
      if (p.state !== 'haustür' || p.age < 5) return true;
      this.w.workshop.wunsch.ankunft(p);
      if (place(p) !== STATION && !this.delivered.has(p.house)) {
        this.delivered.add(p.house);
        this.total++;
        this.w.emit('geliefert', p.house);
      }
      return false;
    });
  }

  private move(p: Parcel, state: ParcelState, slot: number, carrier = -1): void {
    p.from = this.position(p);
    p.t = 0;
    p.state = state;
    p.slot = slot;
    p.carrier = carrier;
    p.age = 0;
  }
  private slotFree(state: ParcelState, n: number, carrier = -1): number {
    for (let i = 0; i < n; i++) if (!this.list.some((p) => p.state === state && p.slot === i && (carrier < 0 || p.carrier === carrier))) return i;
    return -1;
  }

  /** Lädt an der Werkstatt; gibt true zurück, solange sich Warten lohnt. */
  loading(t: Train, dt: number): boolean {
    this.hop -= dt;
    const slot = this.slotFree('waggon', CAPACITY);
    const ready = this.reif(), mein = this.mine(ready);
    if (slot < 0 && mein && this.hop <= 0) {
      this.hop = 0.85;
      this.tauschen(mein, 'waggon');
    } else if (slot >= 0 && ready.length && this.hop <= 0) {
      this.hop = 0.85;
      this.move(mein ?? ready[0]!, 'waggon', slot, t.id);
    }
    return this.count('waggon') < CAPACITY && ready.length > 0;
  }
  unloading(_t: Train, dt: number): boolean {
    this.hop -= dt;
    const full = this.list.filter((q) => q.state === 'waggon' && q.t >= 1), p = this.mine(full) ?? full[0];
    const slot = this.slotFree('halle', HALL_SLOTS);
    if (p && this.hop <= 0 && (slot >= 0 || this.mine([p]))) {
      this.hop = 0.85;
      if (slot >= 0) this.move(p, 'halle', slot);
      else this.tauschen(p, 'halle');
    }
    return p !== undefined && slot >= 0;
  }

  *van(c: Vehicle): Generator<number | void, void, void> {
    const courier = () => this.w.people.couriers[c.id]!;
    yield* this.w.wait(3 + c.id * 7);
    for (;;) {
      c.note = 'wartet am Bauhof auf Päckchen';
      const there = () => this.list.filter((q) => q.state === 'halle' && q.t >= 1 && q.round <= this.round);
      while (there().length < (this.wishes.length && !this.mine(there()) ? 3 : 1) || this.w.hour < 5.5) yield* this.w.wait(1);
      c.note = 'lädt Päckchen ein';
      for (let i = 0; i < 6; i++) {
        const ready = there(), p = this.mine(ready) ?? ready.find((q) => place(q) === STATION) ?? ready[0];
        if (!p) break;
        this.move(p, 'wagen', i, c.id);
        yield* this.w.wait(1.1);
      }
      let load = this.list.filter((p) => p.state === 'wagen' && p.carrier === c.id);
      let at = { x: YARD[0]!.lane.path.xs[0]!, z: YARD[0]!.lane.path.zs[0]! };
      while (load.length) {
        load.sort((a, b) => Math.hypot(place(a).x - at.x, place(a).z - at.z) - Math.hypot(place(b).x - at.x, place(b).z - at.z));
        const p = this.mine(load) ?? load[0]!;
        load = load.filter((q) => q !== p);
        const h = place(p);
        const stop = nearestStop(h.door[0], h.door[1]);
        c.note = `bringt ein Päckchen zu ${h.name}`;
        yield* this.w.traffic.driveTo(c, stop.lane, stop.s);
        // Inzwischen schon zugestellt
        if (p.state !== 'wagen') continue;
        const o = this.w.traffic.pose(c, pose());
        const side: [number, number] = [o.x - o.dz * 1.25 - o.dx * 0.4, o.z + o.dx * 1.25 - o.dz * 0.4];
        const m = courier();
        m.x = side[0];
        m.z = side[1];
        m.heading = Math.atan2(h.door[0] - m.x, h.door[1] - m.z);
        m.visible = true;
        m.carry = true;
        this.move(p, 'getragen', 0, m.id);
        yield* this.w.wait(0.7);
        const d: [number, number] = [h.door[0] + Math.sin(h.ry) * 0.5, h.door[1] + Math.cos(h.ry) * 0.5];
        yield* this.w.people.line(m, [d], 1.7);
        if (h === STATION) this.move(p, 'talstation', this.slotFree('talstation', 12));
        else this.move(p, 'haustür', 0);
        m.carry = false;
        m.pose = 'wink';
        yield* this.w.wait(1.2);
        m.pose = 'steh';
        yield* this.w.people.line(m, [side], 1.9);
        m.visible = false;
        at = h;
        load = load.filter((q) => q.state === 'wagen');
      }
      c.note = 'fährt leer zurück';
      yield* this.w.traffic.park(c, c.home);
    }
  }

  private tmp = pose();
  position(p: Parcel): V3 {
    let to: V3;
    const o = this.tmp;
    switch (p.state) {
      case 'werk':
        return this.w.workshop.position(p);
      case 'band':
        to = beltAt(p.belt);
        break;
      case 'beiseite':
        to = stapelplatz(p.slot);
        break;
      case 'schlitten':
        return this.w.weihnachtsmann.paket(p).at;
      case 'waggon': {
        const t = this.w.rail.trains[1]!;
        this.w.rail.carPose(t, 1 + (p.slot % 3), o);
        const k = Math.floor(p.slot / 3), u = (k % 2) * 1.5 - 0.75, v = Math.floor(k / 2) * 1 - 0.5;
        to = [o.x + o.dx * u - o.dz * v, 1.32, o.z + o.dz * u + o.dx * v];
        break;
      }
      case 'halle':
        to = hallSlot(p.slot);
        break;
      case 'wagen':
        this.w.traffic.pose(this.w.traffic.cars[p.carrier]!, o);
        to = [o.x - o.dx * 0.8, 0.7, o.z - o.dz * 0.8];
        break;
      case 'talstation':
        to = [59.3 + (p.slot % 4) * 0.85, 0.02 + Math.floor(p.slot / 4) * 0.7, 3.3];
        break;
      case 'getragen': {
        const m = this.w.people.list[p.carrier]!;
        to = [m.x + Math.sin(m.heading) * 0.36, m.y + 0.5 + p.slot * 0.5, m.z + Math.cos(m.heading) * 0.36];
        break;
      }
      default: {
        const h = houses[p.house]!;
        to = [h.door[0] + Math.cos(h.ry) * 0.62, h.y + 0.02, h.door[1] - Math.sin(h.ry) * 0.62];
      }
    }
    if (p.t >= 1 || !p.from) return to;
    const e = p.t * p.t * (3 - 2 * p.t), f = p.from;
    return [f[0] + (to[0] - f[0]) * e, f[1] + (to[1] - f[1]) * e + Math.sin(e * Math.PI) * 0.9, f[2] + (to[2] - f[2]) * e];
  }
  visible(p: Parcel): boolean {
    return p.state !== 'drinnen' && !(p.state === 'schlitten' && !this.w.weihnachtsmann.paket(p).größe) && !(p.state === 'wagen' && p.t >= 1) && !(p.state === 'getragen' && !this.w.people.list[p.carrier]!.visible);
  }
}
