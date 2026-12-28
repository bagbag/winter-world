import type { XZ } from '../core/path.ts';
import type { People, Person } from './people.ts';
import { YARD } from './traffic.ts';
import type { Script } from './visit.ts';

/** Garagentor des Bauhofs, Platz auf der Rampe, Pausenplatz davor (view/buildings.ts) */
const GATE: XZ = [5.5, 58.75], RAMP: XZ = [-1.55, 55.4], RAMP_Y = 0.98;
const REST: readonly XZ[] = [[7.3, 59.35], [6.3, 59.35]];

/**
 * Zwei Verlader: Einer steht auf der Rampe der Güterhalle und wirft, einer steht am Lieferwagen und fängt.
 * Sie lesen nur, was `parcels.ts` gerade umlädt, und halten nichts auf.
 */
export class Loaders {
  readonly crew: readonly [ramp: Person, van: Person];
  private readonly people: People;

  constructor(people: People) {
    this.people = people;
    const o = { visible: false, within: 'bauhof', x: GATE[0], z: GATE[1] };
    this.crew = [people.add('Verlader Sepp', 0.08, { ...o, hat: 0.6 }), people.add('Verlader Bruno', 0.56, { ...o, hat: 0.1 })];
    this.crew[0].script = this.ramp(this.crew[0]);
    this.crew[1].script = this.van(this.crew[1]);
  }

  private get shift(): boolean {
    return this.people.between(5.4, 20.6) && this.people.w.weather.kind !== 'sturm';
  }
  private get train(): boolean {
    const r = this.people.w.rail;
    return r.trains.some((t) => t.kind === 'güter' && (t.stop === 'güterhalle' || (t.done.has('werkstatt') && !t.done.has('güterhalle') && r.eta(t) < 22)));
  }
  /** Ein leerer Lieferwagen biegt gleich ein, und es liegt etwas für ihn da */
  private get coming(): boolean {
    const w = this.people.w;
    return w.parcels.count('halle') > 0 && w.traffic.cars.some((c, i) => i < 2 && c.lane === YARD[i]!.lane && c.s < YARD[i]!.s && c.s > YARD[i]!.s - 34);
  }
  /** Lieferwagen, der auf Päckchen wartet oder gerade beladen wird */
  private get waiting(): number {
    const w = this.people.w, moving = w.parcels.list.find((p) => p.state === 'wagen' && p.t < 1);
    if (moving) return moving.carrier;
    return w.parcels.count('halle') ? w.traffic.cars.findIndex((c, i) => i < 2 && c.parked && c.lane === YARD[i]!.lane && c.s === YARD[i]!.s) : -1;
  }
  private get busy(): boolean {
    return this.train || this.waiting >= 0 || this.coming;
  }

  private *off(p: Person, i: number): Script {
    const P = this.people, w = P.w;
    p.note = 'wärmt sich im Bauhof auf';
    while (!this.shift) yield* w.wait(1 + i * 0.6);
    p.visible = true;
    p.within = '';
    [p.x, p.z] = GATE;
    p.heading = p.goal = 0;
    yield* P.line(p, [[GATE[0] + 0.2, 59.4], REST[i]!], 1.3);
  }
  private *in(p: Person): Script {
    yield* this.people.line(p, [[GATE[0] + 0.2, 59.4], GATE], 1.3);
    p.visible = false;
    p.within = 'bauhof';
  }
  /** Tee vor dem Tor. Mal redet der eine, mal der andere. */
  private *rest(p: Person, i: number): Script {
    const P = this.people, w = P.w;
    p.hold = 'becher';
    while (this.shift && !this.busy) {
      p.note = i ? 'trinkt Tee und hört nicht zu' : 'trinkt Tee und erzählt vom größten Paket';
      const other = this.crew[1 - i]!, near = Math.hypot(other.x - p.x, other.z - p.z) < 1.4;
      yield* P.stay(p, 0.5, near ? [other.x, other.z] : [p.x, 65], near && Math.floor(w.time / 5) % 5 === i * 2 ? 'plauder' : 'steh');
    }
    p.hold = '';
  }

  private *ramp(p: Person): Script {
    const P = this.people, w = P.w, down: XZ = [0.9, 57.3];
    for (;;) {
      if (p.within) yield* this.off(p, 0);
      if (!this.shift) yield* this.in(p);
      else if (!this.busy) yield* this.rest(p, 0);
      else {
        yield* P.line(p, [[4.4, 59.3], down, [0.7, 55.6]], 1.6);
        p.lift = RAMP_Y;
        yield* P.line(p, [RAMP], 1.2);
        while (this.busy && this.shift) {
          const q = w.parcels.list.find((k) => k.t < 1 && (k.state === 'halle' || k.state === 'wagen'));
          p.note = this.train ? 'holt die Päckchen aus dem Waggon' : 'reicht jedes Päckchen einzeln an, fast ohne zu werfen';
          p.goal = !q ? -Math.PI / 2 : q.state === 'halle' ? Math.atan2(-0.6, -1) : Math.atan2(-1, 0.8);
          p.pose = q ? (q.state === 'wagen' ? 'wirf' : 'arbeit') : 'steh';
          if (p.greet > 0) yield* P.wave(p);
          yield;
        }
        p.pose = 'steh';
        yield* P.line(p, [[0.7, 55.6]], 1.2);
        p.lift = 0;
        yield* P.line(p, [down, [4.4, 59.3], REST[0]!], 1.4);
      }
      yield;
    }
  }

  private *van(p: Person): Script {
    const P = this.people, w = P.w, lane = 57;
    for (;;) {
      if (p.within) yield* this.off(p, 1);
      if (!this.shift) yield* this.in(p);
      else if (!this.busy) yield* this.rest(p, 1);
      else {
        const i = this.waiting;
        if (i < 0) {
          // Zug oder Wagen kommt gleich: schon einmal bereitstehen
          yield* P.line(p, [...(p.z > 58 ? [[4.4, 59.3] as const] : []), [2.6, lane]], 1.4);
          p.note = 'macht schon einmal Platz im Wagen';
          while (this.busy && this.waiting < 0 && this.shift) yield* P.stay(p, 0.5, [-6, 58]);
        } else {
          const x = YARD[i]!.lane.path.at(YARD[i]!.s, { x: 0, y: 0, z: 0, dx: 0, dz: 0 }).x + 4;
          yield* P.line(p, [...(p.z > 58 ? [[4.4, 59.3] as const, [2.6, lane] as const] : []), [x, lane]], 1.6);
          while (this.waiting === i && this.shift) {
            const q = w.parcels.list.some((k) => k.state === 'wagen' && k.t < 1);
            p.note = q ? 'fängt jedes Päckchen. Fast jedes' : 'wartet mit offenen Armen auf das nächste Päckchen';
            p.goal = q ? Math.atan2(-1, 0.4) : Math.PI * 0.75;
            p.pose = q ? 'arbeit' : 'steh';
            if (p.greet > 0) yield* P.wave(p);
            yield;
          }
          p.pose = 'steh';
        }
        if (!this.busy || !this.shift) yield* P.line(p, [[2.6, lane], [4.4, 59.3], REST[1]!], 1.4);
      }
      yield;
    }
  }
}
