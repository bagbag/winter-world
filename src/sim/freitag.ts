import { LINK_IN, LINK_OUT } from '../world/layout.ts';
import { RAMP, onPart, onTour, tour, type Part } from '../world/freitag.ts';
import { ring } from '../world/table/network.ts';
import type { Blocks } from './blocks.ts';
import type { Crossings, Track } from './crossing.ts';
import type { Halten } from './ring.ts';
import { Line, type LineStop, type LineTrain, type LineVehicle, type SavedVehicle } from './line.ts';
import { JOIN, LEAVE, type EdgeId, type Guest, type Rail } from './rail.ts';

export const FREITAG = 'fahrzeug:freitag', FABRIK = 'ort:werkstatt';
const PLAN: Omit<LineTrain, 'start'> = { id: FREITAG, name: 'Kurzer Freitag', speed: 7.5, cars: [['elok', 5.6], ['güter', 5], ['gepäck', 5.6]] };
const GAP = 4;
/** Weiter voraus ist auf dem Ring niemand im Weg. */
const SIGHT = 90;
/** Ab hier berühren sich Wagen auf Südbogen und Ring, und bis hier auf Nordbogen und Ring. */
const JOIN_RING = LINK_OUT.to - (LINK_OUT.path.len - LINK_OUT.meet), LEAVE_RING = LINK_IN.from + LINK_IN.free;
/** Die Weichen im Ring */
export const RING_POINTS = { herein: [LINK_IN.from - 1, LEAVE_RING], hinaus: [JOIN_RING, LINK_OUT.to + 1] } as const;
export type SavedFreitag = { readonly train: SavedVehicle; readonly aboard: number; readonly letters: number };
type Via = 'lake' | 'town';
const mod = (a: number, n: number): number => ((a % n) + n) % n;

/**
 * Der Kurze Freitag bringt Päckchen in die Regionen und Wunschzettel in die Geschenkefabrik, ungefähr einmal am Tag.
 *
 * Er fährt als Einziger auf beiden Netzen, auf einem eigenen geschlossenen Weg (world/freitag.ts), und wird deshalb nie von einer Fahrlogik an die andere übergeben.
 * Ob ein Stück frei ist, sagt immer der, dem es gehört: in der Stadt `Rail`, auf dem Ring `Blocks`. Auf den Bögen steht er niemandem im Weg, nur dort wartet er auf das andere Netz.
 */
export class Freitag {
  /** Päckchen im Wagen und Wunschzettel im Gepäckwagen. Nur zu sehen, wie die Fracht des Rings; was damit geschieht, steht in gaben.ts. */
  aboard = 8;
  letters = 0;
  private via: Via = 'lake';
  private readonly lines: Readonly<Record<Via, Line>>;
  private readonly parts: Readonly<Record<Via, readonly Part[]>>;
  private readonly out: Part;
  private readonly on: Part;
  private readonly back: Part;
  private readonly rail: Rail;
  private readonly guest: Guest;

  constructor(rail: Rail, stops: readonly LineStop[]) {
    this.rail = rail;
    // Am Kragenknopf fährt er auf dem Stadtgleis durch, den Streichholzwald beliefert er am Halt Span.
    const halts = stops.filter((s) => s.place !== 'ort:kragenknopf'), a = tour('lake'), b = tour('town');
    this.parts = { lake: a.parts, town: b.parts };
    [this.out, this.on, this.back] = (['hinaus', 'ring', 'herein'] as const).map((n) => a.parts.find((p) => p.on === n)!) as [Part, Part, Part];
    const len = PLAN.cars.reduce((l, [, n]) => l + n + 0.5, -0.5);
    // Am Anfang steht er auf dem Nordbogen vor dem Signal, dort ist nie ein anderer.
    const train = { ...PLAN, start: this.back.u0 + LINK_IN.meet - 1.2 - len / 2 }, all = [...halts, { place: FABRIK, at: RAMP, dwell: 14 }];
    this.lines = { lake: new Line(a.path, all, [train]), town: new Line(b.path, all, [train]) };
    this.guest = { id: 100, kind: 'güter', name: PLAN.name, cars: [], len, edge: 'front', prev: 'front', s: 0, v: 0, vmax: PLAN.speed, state: 'fährt', timer: 0, done: new Set(), stop: null, note: '', left: 0, via: 'lake', joins: -Infinity, leaves: Infinity, solid: false };
    this.show();
  }
  get line(): Line {
    return this.lines[this.via];
  }
  get train(): LineVehicle {
    return this.line.vehicles[0]!;
  }
  private get head(): number {
    return mod(this.train.s + this.train.len / 2, this.line.round);
  }

  /* ------------------------------------------------------------------- Stadt */

  /** Meldet ihn dem Stadtgleis, solange er dort oder auf einem Bogen ist. Auf den Bögen gilt die Stelle des Stadtgleises daneben. */
  private show(): void {
    const g = this.guest, { v, left, state, len } = this.train, { head } = this, tail = head - len;
    const { back, out, rail } = this, rear = LINK_IN.to - (back.u1 - tail);
    Object.assign(g, { v, left, state, via: this.via, prev: 'front', joins: -Infinity, leaves: Infinity, solid: true });
    if (head < this.on.u1) {
      g.edge = 'front';
      g.prev = this.via;
      g.s = LINK_OUT.from + head - out.u0;
      g.leaves = LEAVE;
      g.solid = tail < out.u0 + LINK_OUT.free;
      // Sein Abschnitt wird erst frei, wenn das Heck hinaus ist.
      rail.guest = g.solid || rail.zones.some((z) => z.holder === g.id) ? g : null;
      return;
    }
    rail.guest = head < back.u0 ? null : g;
    if (head < back.u1) g.edge = 'front', g.s = LINK_IN.to - (back.u1 - head);
    else {
      const p = this.parts[this.via].find((q) => head < q.u1) ?? this.parts[this.via].at(-1)!;
      g.edge = p.on as EdgeId;
      g.s = onPart(p, head);
      if (p.on !== 'front') g.leaves = LEAVE;
    }
    if (rear < LINK_IN.to + 1) {
      g.joins = JOIN;
      g.solid = rear > JOIN + 3;
    }
  }
  /** Am Abzweig Süd gehorcht er der Weiche, bis sie für ihn gestellt ist. Bis dorthin sind beide Wege gleich. */
  private steer(): void {
    const { rail } = this, want: Via = rail.route === 'stadt' ? 'town' : 'lake', fork = this.parts[this.via].at(-1)!.u0;
    if (want === this.via || this.head < this.back.u1 + this.train.len || this.head > fork || rail.holder(1) === this.guest) return;
    const now = this.line.save()[0]!, to = this.lines[want];
    // Ein Halt hinter dem Abzweig liegt auf dem anderen Weg näher oder weiter weg.
    if (to.load([{ ...now, left: now.left + (now.s + now.left > fork ? to.round - this.line.round : 0) }])) this.via = want;
  }

  /* -------------------------------------------------------------------- Ring */

  /** Seine Spitze auf dem Ring, auf den Bögen an der Stelle des Rings daneben; null, wenn er dort niemanden etwas angeht */
  private get ringHead(): number | null {
    const { head } = this;
    return head - this.train.len > this.out.u0 + LINK_OUT.free && head - this.train.len < this.back.u0 + LINK_IN.free ? onPart(this.on, head) : null;
  }
  /** Freier Weg eines Ringzugs mit der Spitze `head` bis hinter den Freitag */
  behind(head: number): number {
    const own = this.ringHead, tail = own === null ? -Infinity : own - this.train.len;
    // Beim Einfädeln hält ihn erst die Weiche frei.
    if (tail < JOIN_RING + 3) return Infinity;
    const d = mod(tail - head, ring.len);
    return d < SIGHT ? d - GAP : Infinity;
  }
  /** Für die Schranken des Rings */
  readonly track: Track = { margin: (s, half) => (this.passes(s) ? this.line.margin(onTour(this.on, s), half) : Infinity) };
  /** Weg seiner Spitze bis zur Stelle `s` auf dem Ring oder einem der Bögen, negativ dahinter */
  ahead(on: 'ring' | 'hinaus' | 'herein', s: number): number {
    return this.line.ahead(this.train, onTour({ ring: this.on, hinaus: this.out, herein: this.back }[on], s));
  }
  private passes(s: number): boolean {
    return s > this.on.s0 && s < this.on.s1;
  }

  /* ------------------------------------------------------------------ Fahren */

  step(dt: number, blocks: Blocks, crossings: Crossings, others: Line, hält: Halten): void {
    this.steer();
    this.show();
    const { train: v, line, ringHead: own } = this;
    let room = this.rail.guest ? this.rail.room(this.guest) : Infinity;
    if (own === null) blocks.leave(FREITAG);
    else {
      room = Math.min(room, blocks.room(FREITAG, own, v.len, v.v, v.left));
      for (const o of others.vehicles) {
        const d = mod(o.s - o.len / 2 - own, ring.len);
        if (d < SIGHT && own + d > JOIN_RING && own + d < LEAVE_RING) room = Math.min(room, d - GAP);
      }
      room = Math.min(room, crossings.trainLimit(crossings.gates[0]!.track, (s) => (this.passes(s) ? this.ahead('ring', s) : -Infinity)), hält(v, (s) => (this.passes(s) ? this.ahead('ring', s) : -Infinity)));
    }
    line.step(dt, () => room);
    this.show();
  }
  /** Für den Anfang und nach dem Laden */
  settle(blocks: Blocks): void {
    const own = this.ringHead;
    if (own === null) blocks.leave(FREITAG);
    else blocks.settle(FREITAG, own, this.train.len);
  }

  /* --------------------------------------------------------------- Speichern */

  /** Die Züge der Stadt merkt sich niemand, sie beginnen am Startplatz. Deshalb gilt auch seine Lage nur, wo er ihnen nicht begegnet: auf dem Ring. */
  save(): SavedFreitag {
    return { train: this.line.save()[0]!, aboard: this.aboard, letters: this.letters };
  }
  /** Nimmt die Lage nur auf freier Strecke des Rings und mit Abstand zu dessen Zügen an, sonst bleibt er am Startplatz. */
  restore(s: SavedFreitag, others: Line): void {
    const { line } = this, start = line.save();
    if ([s.aboard, s.letters].every((n) => Number.isInteger(n) && n >= 0 && n <= 8)) this.aboard = s.aboard, this.letters = s.letters;
    if (!line.load([s.train])) return;
    const own = onPart(this.on, this.head), { len } = this.train;
    const free = own - len > LINK_OUT.to + 1 && own < LINK_IN.from - 1 && others.vehicles.every((o) => {
      const ahead = mod(o.s - o.len / 2 - own, ring.len);
      return ahead > GAP && ring.len - ahead - o.len - len > GAP;
    });
    if (!free) line.load(start);
    this.show();
  }
}
