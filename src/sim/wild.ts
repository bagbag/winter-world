import { TAU, angleDamp, damp, makeRng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { heightAt } from '../world/layout.ts';
import type { People } from './people.ts';

export type Deer = {
  x: number; y: number; z: number; heading: number; speed: number; phase: number;
  /** Kopf unten und fressen, 0…1 */
  graze: number;
  /** Kopf hoch und horchen */
  alert: boolean;
};
/** Wo die Krippe steht (view/nature.ts) und wo Tann das Heu hineinlegt */
export const CRIB: XZ = [-69.6, 33];
/** Letzter Punkt des Wildwechsels vor der Lichtung. Hier wird gezögert. */
const EDGE: XZ = [-72.4, 35.6];
const WEST: XZ[] = [[-79, 30.5], [-76.3, 30.7], [-74.2, 32.7], [-73.1, 34.7]];
/** Je Reh: sein Einstand im Wald, der Weg zwischen den Bäumen und der Weg vom Rand der Lichtung an die Krippe. Das vierte bleibt für sich, zwischen ihm und der Krippe liegt die Straße. */
const HERD: { readonly way: readonly XZ[]; readonly crib: readonly XZ[] }[] = [
  { way: WEST, crib: [[-69.9, 35]] },
  { way: [[-82, 31], ...WEST], crib: [[-70, 36.4], [-68.3, 35.9], [-68.1, 34.6]] },
  { way: [[-77.5, 43], [-77.4, 41], [-76.7, 39], [-75.9, 38.2], [-74.1, 38.35], [-72.4, 38], [-72.1, 36.9]], crib: [[-70, 36.4], [-67.3, 36], [-66.7, 33.7]] },
  { way: [[-96.5, -25]], crib: [] },
];

/** Rehe: kommen, wenn Heu in der Krippe liegt und Ruhe herrscht, und gehen wieder, wenn sie leer ist. */
export class Wild {
  readonly deer: Deer[] = HERD.map(({ way: [[x, z] = EDGE] }, i) => ({ x, y: heightAt(x, z), z, heading: i * 1.7, speed: 0, phase: i, graze: 0, alert: false }));
  /** Heu in der Krippe, 0…1 */
  hay = 0;
  private readonly people: People;
  private readonly rng = makeRng(77);
  private readonly legs = HERD.map(({ way, crib }) => {
    const pts = crib.length ? [...way, EDGE, ...crib] : way;
    return { pts, edge: way.length, i: 0, wait: 0, scare: 0 };
  });
  constructor(people: People) {
    this.people = people;
  }
  /** Rehe an der Krippe */
  get guests(): number {
    return this.legs.filter((l, i) => HERD[i]!.crib.length && l.i === l.pts.length - 1).length;
  }

  step(dt: number): void {
    const P = this.people, t = P.w.time;
    const quiet = (): boolean => !P.list.some((p) => p.visible && p.kind !== 'fuchs' && Math.hypot(p.x - CRIB[0], p.z - CRIB[1]) < 4.5);
    this.deer.forEach((d, i) => {
      const l = this.legs[i]!, last = l.pts.length - 1, f = P.fox;
      if (f.visible && Math.hypot(f.x - d.x, f.z - d.z) < 14) l.scare = 6;
      l.scare = Math.max(0, l.scare - dt);
      l.wait = Math.max(0, l.wait - dt);
      const want = this.hay > 0.02 && l.scare === 0 && P.w.weather.kind !== 'sturm' ? last : 0;
      const eating = l.i === last && last > 0;
      // Zögern am Waldrand, solange jemand an der Krippe steht
      const shy = want === last && l.i === l.edge && !quiet();
      let speed = 0;
      if (l.i !== want && l.wait === 0 && !shy) {
        const to = l.pts[l.i + Math.sign(want - l.i)]!, dx = to[0] - d.x, dz = to[1] - d.z, q = Math.hypot(dx, dz);
        const ahead = this.deer.some((o) => o !== d && Math.hypot(o.x - d.x - (dx / (q || 1)) * 1.2, o.z - d.z - (dz / (q || 1)) * 1.2) < 0.9);
        if (q < 0.1) {
          l.i += Math.sign(want - l.i);
          if (l.i === want) l.wait = this.rng.range(3, 12);
          else if (l.i === 1) l.wait = this.rng.range(0.5, 4);
        } else if (!ahead || first(i, this.deer, d)) {
          speed = l.scare > 0 ? 3.4 : 1.05;
          d.heading = angleDamp(d.heading, Math.atan2(dx, dz), 4, dt);
          const s = Math.min(q, d.speed * dt);
          d.x += (dx / q) * s;
          d.z += (dz / q) * s;
        }
      } else if (l.wait === 0 && want === 0 && l.i === 0 && Math.sin(t * 0.05 + i * 2) > 0.7) {
        // Am Einstand dreht sich jedes mal um sich selbst, ohne wegzulaufen.
        d.heading += Math.sin(t * 0.4 + i) * 0.25 * dt;
      }
      d.speed = damp(d.speed, speed, 5, dt);
      d.phase = (d.phase + d.speed * dt * 3.2) % TAU;
      d.y = damp(d.y, heightAt(d.x, d.z), 10, dt);
      d.alert = l.scare > 0 || shy;
      if (eating) {
        d.heading = angleDamp(d.heading, Math.atan2(CRIB[0] - d.x, CRIB[1] - d.z), 2, dt);
        this.hay = Math.max(0, this.hay - dt * 0.0035);
      }
      d.graze = damp(d.graze, !d.alert && d.speed < 0.05 && (eating ? Math.sin(t * 0.4 + i * 2) > -0.6 : Math.sin(t * 0.16 + i * 2) > 0.1) ? 1 : 0, 1.8, dt);
    });
  }
}
/** Bei Gegenverkehr auf dem Wechsel hat das Reh mit der kleineren Nummer Vortritt. */
const first = (i: number, all: readonly Deer[], d: Deer): boolean => all.every((o, j) => j >= i || Math.hypot(o.x - d.x, o.z - d.z) > 1.6);
