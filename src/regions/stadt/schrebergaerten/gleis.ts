import { Path, pose as spot, spline, type XZ } from '../../../core/path.ts';

/* Gleis und Fahrplan der Gartenbahn, ohne three. Orte gelten im Garten. */
/** Oberkante des Hochbeets */
export const Y = 0.5;
/** Mitte des Gleises auf dem Beet */
export const gleis = new Path(spline([[-2.2, 0.75], [-1.2, 0.42], [0, 0.72], [1.2, 0.5], [2.15, 0.62], [2.38, 1.5], [2.05, 2.55], [1, 2.78], [0.1, 2.3], [-0.9, 2.2], [-1.7, 2.82], [-2.35, 2.2], [-2.05, 1.5]] as XZ[], true), true, 0.05);
const TEMPO = 0.62, PAUSE = 7;
export const HALT = gleis.nearest(-0.1, 2.25).s;
/** Weg des Zuges: anfahren, Runde, bremsen, halten. Allein aus der Weltzeit. */
export function fahrt(time: number): number {
  const L = gleis.len, a = 1.6, run = L / TEMPO + a, t = ((time % (run + PAUSE)) + run + PAUSE) % (run + PAUSE);
  const s = t >= run ? L : t < a ? (TEMPO * t * t) / (2 * a) : t > run - a ? L - (TEMPO * (run - t) ** 2) / (2 * a) : TEMPO * (t - a / 2);
  return HALT + s;
}
const o = spot();
export const at = (s: number): { x: number; z: number; ry: number } => { gleis.at(((s % gleis.len) + gleis.len) % gleis.len, o); return { x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz) }; };
/** Fahrzeug über zwei Achsen gestellt, damit es in der Kurve auf dem Gleis bleibt */
export function wagen(s: number): { x: number; z: number; ry: number } {
  const a = at(s + 0.11), b = at(s - 0.11);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ry: Math.atan2(a.x - b.x, a.z - b.z) };
}
export const ZUG = 4, ABSTAND = 0.37;
export const BERG: readonly [x: number, z: number, r: number, h: number] = [1.72, 0.74, 0.78, 1.0];
