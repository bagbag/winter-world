import { approach } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { QUARTERS, trafos } from '../world/layout.ts';
import { nearestStop, type Vehicle } from './traffic.ts';
import type { World } from './world.ts';

/**
 * Stromnetz. Fünf Viertel der Stadt hängen am Schaltpult und fallen gemeinsam aus, die Werkstatt hat ein eigenes Aggregat.
 * Danach folgen die Regionen, in denen jemand reparieren kann (`crew`). Volta fährt nur in der Stadt.
 */
export class Power {
  readonly w: World;
  level = QUARTERS.map(() => 1);
  failed: boolean[] = QUARTERS.map(() => false);
  working = -1;
  private queue: { q: number; t: number }[] = [];
  private readonly crews: number[] = [];

  constructor(w: World) {
    this.w = w;
  }
  /** In diesem Viertel kann jemand vor Ort reparieren, also darf es mit ausfallen. */
  crew(q: number): void {
    this.crews.push(q);
  }
  /** Eine Gegend außerhalb der Stadt, in der noch Licht brennt und jemand die Sicherung wechseln kann */
  mayShort(q: number): boolean {
    return this.crews.includes(q) && !this.failed[q] && !this.out;
  }
  /** Kurzschluss: Nur diese Gegend wird dunkel, bis ihre eigenen Leute sie reparieren. */
  short(q: number): boolean {
    if (!this.mayShort(q)) return false;
    this.failed[q] = true;
    return true;
  }
  repair(q: number): void {
    this.failed[q] = false;
    this.w.emit('strom', q);
  }
  /** Stromausfall in der Stadt */
  get out(): boolean {
    return trafos.some((t) => this.failed[t.q]) || this.queue.length > 0;
  }
  blackout(): boolean {
    if (this.out) return false;
    this.queue = [2, 0, 1, 3, 4, ...this.crews].map((q, i) => ({ q, t: 0.2 + i * 0.35 }));
    this.w.emit('stromausfall', 0);
    return true;
  }
  step(dt: number): void {
    for (const e of this.queue) {
      e.t -= dt;
      if (e.t <= 0) this.failed[e.q] = true;
    }
    this.queue = this.queue.filter((e) => e.t > 0);
    for (let i = 0; i < this.level.length; i++) this.level[i] = approach(this.level[i]!, this.failed[i] ? 0 : 1, this.failed[i] ? dt * 2.5 : dt * 0.55);
  }

  *electrician(c: Vehicle): Generator<number | void, void, void> {
    for (;;) {
      c.note = 'trinkt Tee und hofft auf eine ruhige Schicht';
      while (!trafos.some((t) => this.failed[t.q])) yield* this.w.wait(0.5);
      yield* this.w.wait(2);
      const p = this.w.people.volta;
      for (let q = this.next(c); q >= 0; q = this.next(c)) {
        const t = trafos[q]!;
        const stop = nearestStop(t.x, t.z);
        c.note = `eilt zum Trafohäuschen ${QUARTERS[q]}`;
        yield* this.w.traffic.driveTo(c, stop.lane, stop.s);
        const o = this.w.traffic.pose(c, pose());
        const out: [number, number] = [o.x - o.dz * 1.25, o.z + o.dx * 1.25];
        p.x = out[0];
        p.z = out[1];
        p.visible = true;
        const s = Math.sin(t.ry), co = Math.cos(t.ry), before = (x: number, z: number): [number, number] => [t.x + x * co + z * s, t.z - x * s + z * co];
        // Vor dem Hebel neben der Tür, eine Armlänge entfernt
        yield* this.w.people.line(p, [before(0.4, 1.7), before(0.86, 1.24)], 2.6);
        p.heading = p.goal = t.ry + Math.PI;
        p.pose = 'hebel';
        this.working = q;
        c.note = `repariert das Netz: ${QUARTERS[q]}`;
        // Greift hoch, hält kurz, zieht. Erst dann kommt das Licht, und sie freut sich.
        yield* this.w.wait(1.02);
        this.repair(q);
        yield* this.w.wait(0.5);
        // Stolz zur Stadt gewandt, in der es gerade hell wird
        p.goal = t.ry;
        yield* this.w.wait(1.7);
        this.working = -1;
        p.pose = 'steh';
        yield* this.w.wait(0.2);
        yield* this.w.people.line(p, [out], 2.4);
        p.visible = false;
      }
      this.w.chronicle.log('strom', 'Alle Viertel leuchten wieder. Elektrikerin Volta nennt die Ursache „pelzig“.', 7);
      c.note = 'fährt zurück zum Bauhof';
      yield* this.w.traffic.park(c, c.home);
    }
  }
  private next(c: Vehicle): number {
    const o = this.w.traffic.pose(c, pose());
    let best = -1, bd = Infinity;
    for (const t of trafos)
      if (this.failed[t.q]) {
        const d = Math.hypot(t.x - o.x, t.z - o.z);
        if (d < bd) {
          bd = d;
          best = t.q;
        }
      }
    return best;
  }
}
