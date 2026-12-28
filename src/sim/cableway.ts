import { lerp } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { PEAK, heightAt, poi, walk } from '../world/layout.ts';
import type { People, Person } from './people.ts';
import type { Script } from './visit.ts';

type P3 = readonly [number, number, number];
export type Stop = 'tal' | 'mitte' | 'gipfel';
/** Von unten nach oben: Wegpunkt am Ausgang und Weg ab Tal. Der Weg zählt beim Vergleich von Zielen, Warten eingerechnet. */
export const STOPS: Readonly<Record<Stop, { readonly node: string; readonly cost: number }>> = {
  tal: { node: 'seilbahn', cost: 0 }, mitte: { node: 'bergbahn', cost: 25 }, gipfel: { node: 'gipfelbahn', cost: 62 },
};
export const SEATS = 2;
/** So viele Sekunden steht man oben ohne Strom, dann geht man hinein. */
const PATIENCE = 20;
const CABINS = 6;
/** Boden der Kabine unter dem Seil, Oberkante des Dachs ebenso */
const FLOOR = 2.45, HALF = 1.5;
const VALLEY: P3 = [58, 4.4, 0.4], MIDDLE: P3 = [61.2, heightAt(61.2, -16.6) + 3.9, -16.6], TOP: P3 = [80.4, PEAK.y + 3.9, -40.6];

type Prop = readonly [t: number, lift: number];
/**
 * Stützen je Strecke: Anteil des Wegs und Höhe über der Geraden zwischen den Stationen.
 * Die jeweils letzte steht auf der Geländekante. Ohne sie liefe das Seil durch den Fels.
 */
export const PROPS: readonly (readonly Prop[])[] = [[[0.75, 1.5]], [[0.42, 2.3], [0.86, 3.4]]];
/** Durchhang je Feld, gemessen am Anteil des Wegs; halber Rollenbogen an den Stützen in Einheiten */
const SAG = [0.8, 2.2], ROLLERS = 1.3;
/** Höhe des Seils über der Geraden */
function lift(i: number, t: number, length: number): number {
  const p: Prop[] = [[0, 0], ...PROPS[i]!, [1, 0]];
  const taut = (v: number): number => {
    const k = Math.max(1, p.findIndex((q) => q[0] >= v)), [a, ya] = p[k - 1]!, [b, yb] = p[k]!, u = (v - a) / (b - a);
    return lerp(ya, yb, u) - SAG[i]! * (b - a) ** 2 * 4 * u * (1 - u);
  };
  // Gleitendes Mittel: Über den Rollen wird aus dem Knick ein Bogen, an den Stationen bleibt die Höhe.
  const r = Math.min(ROLLERS / length, t, 1 - t);
  let sum = 0;
  for (let k = -8; k <= 8; k++) sum += taut(t + (k / 8) * r);
  return sum / 17;
}

/** Punkte je Strecke */
const STEPS = 60;
/** Seil als geschlossener Zug: hinauf auf der einen, herunter auf der anderen Seite. Einzige Quelle, auch für die Ansicht. */
const rope: P3[] = [];
const mark: Record<Stop, { up: number; down: number }> = { tal: { up: 0, down: 0 }, mitte: { up: 0, down: 0 }, gipfel: { up: 0, down: 0 } };
{
  const legs = [[VALLEY, MIDDLE], [MIDDLE, TOP]] as const;
  const normal = legs.map(([a, b]): XZ => {
    const dx = b[0] - a[0], dz = b[2] - a[2], q = Math.hypot(dx, dz);
    return [-dz / q, dx / q];
  });
  // An der Mittelstation biegt das Seil ab. Beide Strecken treffen sich auf der Winkelhalbierenden, sonst spränge es zur Seite.
  const [m, n] = normal as [XZ, XZ], fold = 1 + m[0] * n[0] + m[1] * n[1], bend: XZ = [(m[0] + n[0]) / fold, (m[1] + n[1]) / fold];
  const lane = (side: number): P3[] => {
    const l: P3[] = [];
    for (const [i, [a, b]] of legs.entries()) {
      const q = Math.hypot(b[0] - a[0], b[2] - a[2]), u = i ? bend : m, v = i ? n : bend, o = HALF * side;
      for (let k = i; k <= STEPS; k++) {
        const t = k / STEPS;
        l.push([lerp(a[0] + u[0] * o, b[0] + v[0] * o, t), lerp(a[1], b[1], t) + lift(i, t, q), lerp(a[2] + u[1] * o, b[2] + v[1] * o, t)]);
      }
    }
    return l;
  };
  const turn = (a: P3, b: P3, from: P3, to: P3) => {
    const q = Math.hypot(to[0] - from[0], to[2] - from[2]), c = a.map((v, k) => (v + b[k]!) / 2);
    for (let k = 1; k < 10; k++) {
      const t = (k / 10) * Math.PI, u = Math.cos(t), v = Math.sin(t) * HALF;
      rope.push([c[0]! + (a[0] - c[0]!) * u + ((to[0] - from[0]) / q) * v, c[1]! + (a[1] - c[1]!) * u, c[2]! + (a[2] - c[2]!) * u + ((to[2] - from[2]) / q) * v]);
    }
  };
  const up = lane(1), down = lane(-1).reverse();
  rope.push(...up);
  turn(up.at(-1)!, down[0]!, MIDDLE, TOP);
  mark.mitte.up = STEPS;
  mark.mitte.down = rope.length + STEPS;
  // Oben hält die Kanzel nur an einer Seite: Hier steigt man aus und ein.
  mark.gipfel.up = mark.gipfel.down = 2 * STEPS;
  rope.push(...down);
  mark.tal.down = rope.length - 1;
  turn(down.at(-1)!, up[0]!, MIDDLE, VALLEY);
  rope.push(up[0]!);
}
const cum = [0];
for (let i = 1; i < rope.length; i++) cum.push(cum[i - 1]! + Math.hypot(...rope[i]!.map((v, k) => v - rope[i - 1]![k]!)));
export const CABLE_LEN = cum.at(-1)!;
/** Weg am Seil bis zu den Halten der Bergfahrt; im Tal beginnt er bei 0. */
export const HALTE = { mitte: cum[mark.mitte.up]!, gipfel: cum[mark.gipfel.up]! } as const;
/** Aufhängepunkt am Seil nach Bogenlänge */
export function ropeAt(s: number): { x: number; y: number; z: number; heading: number } {
  s = ((s % CABLE_LEN) + CABLE_LEN) % CABLE_LEN;
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m]! <= s) lo = m;
    else hi = m;
  }
  const a = rope[lo]!, b = rope[hi]!, t = (s - cum[lo]!) / Math.max(1e-6, cum[hi]! - cum[lo]!);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, heading: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}

/** Aussichtskanzel der Bergstation (regions/stadt/seilbahn-piste/gipfel.ts). Ihre Maße gelten ab der Station, +z zeigt talwärts. */
const TURN = Math.atan2(MIDDLE[0] - TOP[0], MIDDLE[2] - TOP[2]), COS = Math.cos(TURN), SIN = Math.sin(TURN);
const PULPIT = { y: 1.3, stair: 3.19, rim: -0.95, foot: -2.4 } as const;
export const onPulpit = ([x, z]: XZ): XZ => [TOP[0] + x * COS + z * SIN, TOP[2] - x * SIN + z * COS];
/** Fuß der Treppe, dort beginnt der Weg über den Gipfel */
export const PULPIT_FOOT: XZ = [PULPIT.stair, PULPIT.foot - 0.2];
/** Geht über Treppe und Kanzel. Punkte ab der Station. */
export function* pulpit(P: People, p: Person, points: readonly XZ[]): Script {
  for (const _ of P.line(p, points.map(onPulpit), Math.min(p.pace, 1.2))) {
    const z = (p.x - TOP[0]) * SIN + (p.z - TOP[2]) * COS, rise = Math.min(1, Math.max(0, (z - PULPIT.foot) / (PULPIT.rim - PULPIT.foot)));
    P.float(p, PEAK.y + PULPIT.y * rise);
    yield;
  }
}
const STAIR: readonly XZ[] = [[PULPIT.stair, PULPIT.foot], [PULPIT.stair, PULPIT.rim + 0.15]];
/** Vom Fuß der Treppe auf einen Platz der Kanzel und zurück */
export const climb = (P: People, p: Person, to: XZ): Script => pulpit(P, p, [...STAIR, to]);
export const descend = (P: People, p: Person): Script => pulpit(P, p, [STAIR[1]!, STAIR[0]!, PULPIT_FOOT]);

/** Wartende: im Bergdorf links die Fahrt ins Tal, rechts die auf den Gipfel; oben erst am Fuß der Treppe, dann auf der Kanzel */
const ROWS = {
  hinab: Array.from({ length: 6 }, (_, i): XZ => [58.9 + i * 0.5, -18.1]),
  hinauf: Array.from({ length: 4 }, (_, i): XZ => [63 + i * 0.5, -18.1]),
  fuß: Array.from({ length: 5 }, (_, i): XZ => onPulpit([2.5 - i * 0.55, -3.2])),
  kanzel: [[2.7, -0.6], [2.7, -0.05]] as XZ[],
} as const;
type Row = keyof typeof ROWS;

/** Die Seilbahn verbindet Stadt, Bergdorf und Gipfel. Die Gondeln halten nie, man steigt im Vorbeifahren ein und aus. */
export class Cableway {
  readonly cabins: { riders: Person[] }[] = Array.from({ length: CABINS }, () => ({ riders: [] }));
  /** Fahrgäste seit Weltbeginn */
  rides = 0;
  private readonly people: People;
  /** Wo man oben unterkommt, bis `until` gilt. Beginnt und endet am Wegpunkt des Gipfels. */
  private readonly refuge: (p: Person, until: () => boolean) => Script;
  private last = NaN;
  private moved = 0;
  private readonly rows = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, r.map(() => null)])) as unknown as Record<Row, (Person | null)[]>;

  constructor(people: People, refuge: (p: Person, until: () => boolean) => Script) {
    this.people = people;
    this.refuge = refuge;
  }
  place(i: number): number {
    return this.people.w.cable + (i * CABLE_LEN) / CABINS;
  }
  /** Vor den Leuten aufrufen: merkt sich, wie weit das Seil seit dem letzten Mal lief. */
  step(): void {
    const c = this.people.w.cable;
    this.moved = Number.isNaN(this.last) ? 0 : c - this.last;
    this.last = c;
  }
  private runs(): boolean {
    return this.people.w.power.level[4]! > 0.5;
  }
  /** Kabine, die in diesem Schritt an der Marke vorbeikommt */
  private passing(at: number): number {
    for (let i = 0; i < CABINS; i++) if ((((this.place(i) - cum[at]!) % CABLE_LEN) + CABLE_LEN) % CABLE_LEN < this.moved) return i;
    return -1;
  }
  /** Stellt sich an, sobald in der Reihe etwas frei ist. */
  private *queue(p: Person, row: Row): Generator<undefined, XZ> {
    const r = this.rows[row];
    let i: number;
    while ((i = r.indexOf(null)) < 0) yield;
    this.leave(p);
    r[i] = p;
    return ROWS[row][i]!;
  }
  private leave(p: Person): void {
    for (const r of Object.values(this.rows)) if (r.includes(p)) r[r.indexOf(p)] = null;
  }
  private *board(p: Person, from: Stop, up: boolean): Script {
    const P = this.people;
    if (from === 'tal') {
      yield* P.line(p, [[VALLEY[0], 3.25]], p.pace);
      yield* P.w.wait(0.3);
      p.visible = false;
      p.within = 'talstation';
    } else if (from === 'mitte') yield* P.line(p, [yield* this.queue(p, up ? 'hinauf' : 'hinab')], p.pace);
    else {
      yield* P.line(p, [yield* this.queue(p, 'fuß')], p.pace);
      p.goal = TURN;
      yield* climb(P, p, yield* this.queue(p, 'kanzel'));
      p.goal = TURN - Math.PI / 2;
      return;
    }
    p.goal = 0;
  }
  private *alight(p: Person, at: Stop, side: number): Script {
    const P = this.people, door: XZ = at === 'tal' ? [VALLEY[0] + side, 3.3] : at === 'mitte' ? [MIDDLE[0] + 1.2 + side, -18.1] : onPulpit([2.7, side]);
    [p.x, p.z] = door;
    P.float(p, heightAt(...door) + (at === 'gipfel' ? PULPIT.y : 0));
    if (at !== 'gipfel') p.lift = 0;
    p.heading = p.goal = at === 'tal' ? 0 : at === 'mitte' ? Math.PI : TURN + Math.PI / 2;
    p.visible = true;
    p.node = poi[STOPS[at].node]!;
    if (at === 'gipfel') yield* descend(P, p);
    p.lift = 0;
    const n = walk[p.node]!;
    yield* P.line(p, [[n.x, n.z]], p.pace);
  }
  /** Von Station zu Station. Beginnt und endet an den Wegpunkten aus `STOPS`. */
  *ride(p: Person, from: Stop, to: Stop): Script {
    const P = this.people, w = P.w, up = STOPS[to].cost > STOPS[from].cost, way = up ? 'up' : 'down', at = mark[from][way], out = mark[to][way], note = p.note;
    let cabin = -1;
    try {
      p.note = up ? 'nimmt die Seilbahn hinauf' : 'wartet auf eine Gondel ins Tal';
      while (cabin < 0) {
        yield* this.board(p, from, up);
        p.speed = 0;
        for (let ran = w.time; cabin < 0 && (from !== 'gipfel' || w.time - ran < PATIENCE); ) {
          yield;
          if (this.runs()) ran = w.time;
          // Erst kommt heraus, wer oben sitzt, dann steigt ein, wer wartet.
          const i = this.passing(at);
          if (i >= 0 && this.cabins[i]!.riders.length < SEATS) cabin = i;
        }
        if (cabin >= 0) break;
        // Auf dem Gipfel ist es kalt. Bis der Strom wiederkommt, bleibt niemand auf der Kanzel.
        this.leave(p);
        yield* descend(P, p);
        p.lift = 0;
        yield* P.line(p, [[walk[p.node]!.x, walk[p.node]!.z]], p.pace);
        yield* this.refuge(p, () => this.runs());
        p.note = 'wartet auf eine Gondel ins Tal';
      }
      this.cabins[cabin]!.riders.push(p);
      this.leave(p);
      p.visible = false;
      p.within = '';
      p.aboard = 'seilbahn';
      this.rides++;
      do {
        const r = ropeAt(this.place(cabin));
        p.x = r.x;
        p.z = r.z;
        p.heading = p.goal = r.heading;
        P.float(p, r.y - FLOOR);
        p.note = this.runs() ? 'schwebt mit der Seilbahn' : 'sitzt in der Gondel fest und packt ein Brot aus';
        yield;
      } while (this.passing(out) !== cabin);
    } finally {
      this.leave(p);
      if (cabin >= 0) this.cabins[cabin]!.riders.splice(this.cabins[cabin]!.riders.indexOf(p), 1);
      p.aboard = '';
      p.within = '';
      p.note = note;
      p.lift = 0;
    }
    yield* this.alight(p, to, this.cabins[cabin]!.riders.length ? 0.35 : -0.35);
  }
}
