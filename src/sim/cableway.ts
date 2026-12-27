import { lerp } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { PEAK, heightAt, poi, walk } from '../world/layout.ts';
import type { People, Person } from './people.ts';
import type { Script } from './visit.ts';

type P3 = readonly [number, number, number];
export type Stop = 'tal' | 'mitte';
export const SEATS = 2;
const CABINS = 6;
/** Boden der Kabine unter dem Seil, Oberkante des Dachs ebenso */
const FLOOR = 2.45, HALF = 1.5;
const VALLEY: P3 = [58, 4.4, 0.4], MIDDLE: P3 = [61.2, heightAt(61.2, -16.6) + 3.9, -16.6], TOP: P3 = [80.4, PEAK.y + 3.9, -40.6];

type Prop = readonly [t: number, lift: number];
/**
 * Stützen je Strecke: Anteil des Wegs und Höhe über der Geraden zwischen den Stationen.
 * Die jeweils letzte steht auf der Geländekante. Ohne sie liefe das Seil durch den Fels.
 */
export const PROPS: readonly (readonly Prop[])[] = [[[0.75, 1.5]], [[0.42, 1.8], [0.86, 3.4]]];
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
const mark: Record<Stop, { up: number; down: number }> = { tal: { up: 0, down: 0 }, mitte: { up: 0, down: 0 } };
{
  const lane = (side: number): P3[] => {
    const l: P3[] = [];
    for (const [i, [a, b]] of ([[VALLEY, MIDDLE], [MIDDLE, TOP]] as const).entries()) {
      const dx = b[0] - a[0], dz = b[2] - a[2], q = Math.hypot(dx, dz);
      for (let k = 0; k <= STEPS; k++) {
        const t = k / STEPS;
        l.push([a[0] + dx * t - (dz / q) * HALF * side, a[1] + (b[1] - a[1]) * t + lift(i, t, q), a[2] + dz * t + (dx / q) * HALF * side]);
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
  mark.mitte.down = rope.length + STEPS + 1;
  rope.push(...down);
  mark.tal.down = rope.length - 1;
  turn(down.at(-1)!, up[0]!, MIDDLE, VALLEY);
  rope.push(up[0]!);
}
const cum = [0];
for (let i = 1; i < rope.length; i++) cum.push(cum[i - 1]! + Math.hypot(...rope[i]!.map((v, k) => v - rope[i - 1]![k]!)));
export const CABLE_LEN = cum.at(-1)!;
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

/** Die Seilbahn verbindet Stadt und Bergdorf. Die Gondeln halten nie, man steigt im Vorbeifahren ein und aus. */
export class Cableway {
  readonly cabins: { riders: Person[] }[] = Array.from({ length: CABINS }, () => ({ riders: [] }));
  /** Fahrgäste seit Weltbeginn */
  rides = 0;
  private readonly people: People;
  private last = NaN;
  private moved = 0;
  /** Wartende auf dem Bahnsteig der Mittelstation, von West nach Ost */
  private readonly queue: (Person | null)[] = Array<Person | null>(6).fill(null);

  constructor(people: People) {
    this.people = people;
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
  /** Kabine, die in diesem Schritt an der Marke vorbeikommt */
  private passing(at: number): number {
    for (let i = 0; i < CABINS; i++) if ((((this.place(i) - cum[at]!) % CABLE_LEN) + CABLE_LEN) % CABLE_LEN < this.moved) return i;
    return -1;
  }
  /** Von Station zu Station. Beginnt und endet an den Wegpunkten `seilbahn` und `bergbahn`. */
  *ride(p: Person, to: Stop): Script {
    const P = this.people, w = P.w, up = to === 'mitte', at = mark[up ? 'tal' : 'mitte'], out = mark[to], note = p.note;
    let cabin = -1, spot = -1;
    try {
      p.note = up ? 'nimmt die Seilbahn hinauf' : 'wartet auf eine Gondel ins Tal';
      if (up) {
        yield* P.line(p, [[VALLEY[0], 3.25]], p.pace);
        yield* w.wait(0.3);
        p.visible = false;
        p.within = 'talstation';
      } else {
        while ((spot = this.queue.indexOf(null)) < 0) yield;
        this.queue[spot] = p;
        const x = MIDDLE[0] - 2.3 + spot * 0.5;
        yield* P.line(p, [[x, -18.1]], p.pace);
        p.goal = 0;
      }
      p.speed = 0;
      while (cabin < 0) {
        yield;
        // Erst kommt heraus, wer oben sitzt, dann steigt ein, wer wartet.
        const i = this.passing(up ? at.up : at.down);
        if (i >= 0 && this.cabins[i]!.riders.length < SEATS) cabin = i;
      }
      this.cabins[cabin]!.riders.push(p);
      if (spot >= 0) this.queue[spot] = null;
      spot = -1;
      p.visible = false;
      p.within = '';
      p.aboard = 'seilbahn';
      this.rides++;
      while (this.passing(up ? out.up : out.down) !== cabin) {
        const r = ropeAt(this.place(cabin));
        p.x = r.x;
        p.z = r.z;
        p.heading = p.goal = r.heading;
        P.float(p, r.y - FLOOR);
        p.note = w.power.level[4]! > 0.5 ? 'schwebt mit der Seilbahn' : 'sitzt in der Gondel fest und packt ein Brot aus';
        yield;
      }
    } finally {
      if (spot >= 0) this.queue[spot] = null;
      if (cabin >= 0) this.cabins[cabin]!.riders.splice(this.cabins[cabin]!.riders.indexOf(p), 1);
      p.aboard = '';
      p.within = '';
      p.note = note;
      p.lift = 0;
    }
    const side = this.cabins[cabin]!.riders.length ? 0.35 : -0.35, door: XZ = up ? [MIDDLE[0] + 1.2 + side, -18.1] : [VALLEY[0] + side, 3.3];
    [p.x, p.z] = door;
    P.float(p, heightAt(...door));
    p.lift = 0;
    p.heading = p.goal = up ? Math.PI : 0;
    p.visible = true;
    p.node = poi[up ? 'bergbahn' : 'seilbahn']!;
    const n = walk[p.node]!;
    yield* P.line(p, [[n.x, n.z]], p.pace);
  }
}
