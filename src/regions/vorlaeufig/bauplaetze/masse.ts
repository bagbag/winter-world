import { clamp, lerp } from '../../../core/math.ts';
import { within } from './ablauf.ts';
import type { Lage } from './lage.ts';

/** Maße der acht Häuser ohne three: Bau und Bewohner lesen dieselben Zahlen. Ursprung ist die Mitte des Grundstücks, die Allee liegt bei +z. */
export type Masse = {
  readonly w: number; readonly d: number; readonly floors: 1 | 2;
  /** Spalte der Haustür: −1 links, 0 Mitte, 1 rechts */
  readonly doorAt: -1 | 0 | 1;
  /** Die Wand, die zuletzt kommt: immer die zum Betrachter */
  readonly offen: 'vorn' | 'hinten';
};
export const MASSE: readonly Masse[] = [
  { w: 5.4, d: 4.2, floors: 1, doorAt: 0, offen: 'hinten' }, { w: 6, d: 4.3, floors: 2, doorAt: -1, offen: 'hinten' },
  { w: 5.2, d: 4.4, floors: 1, doorAt: 1, offen: 'hinten' }, { w: 5.8, d: 4.2, floors: 2, doorAt: 0, offen: 'hinten' },
  { w: 5.5, d: 4.3, floors: 1, doorAt: -1, offen: 'hinten' }, { w: 6.1, d: 4.4, floors: 2, doorAt: 1, offen: 'hinten' },
  { w: 5.3, d: 4.2, floors: 1, doorAt: 0, offen: 'vorn' }, { w: 5.7, d: 4.3, floors: 2, doorAt: 1, offen: 'vorn' },
];
/** Hausmitte auf dem Grundstück, Oberkante der Bodenplatte, Gartenpforte */
export const HX = -2.9, HZ = -0.6, FY = 0.22, GATE = 5.1;
/** Bretter des Gerüsts; seine Wandseite steht um GERUEST vor der offenen Wand */
export const bretter = (m: Masse): readonly number[] => (m.floors > 1 ? [1.45, 3.05] : [1.3]);
export const GERUEST = 0.62;
export const tuerX = (m: Masse): number => HX + m.doorAt * 0.31 * m.w;

type P2 = readonly [x: number, y: number];
type P3 = readonly [x: number, y: number, z: number];
/** Vier Außenwände, dann Zimmer, Tür und Möbel */
export const waende = (m: Masse): readonly (readonly [P2, P2])[] => {
  const x0 = HX - m.w / 2, x1 = HX + m.w / 2, z0 = HZ - m.d / 2, z1 = HZ + m.d / 2;
  return [[[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]], [[x0, z0], [x0, z1]]];
};
const cuts = [0, 0.2, 0.36, 0.56, 0.72, 1];
/** Wie weit der Strich `i` gezogen ist, 0…1 */
export const gezogen = (bau: number, i: number): number => clamp((within(bau, 'zeichnung') - cuts[i]!) / (cuts[i + 1]! - cuts[i]!));
/** Spitze des Stifts beim Zeichnen */
export function spitze(m: Masse, bau: number): P3 {
  const t = within(bau, 'zeichnung'), i = t >= 0.72 ? 4 : cuts.findIndex((_, k) => t < cuts[k + 1]!), k = gezogen(bau, i);
  if (i === 4) return [HX - m.w / 2 + k * m.w, 0.03, HZ + Math.sin(k * 40) * m.d * 0.36];
  const [p, q] = waende(m)[i]!;
  return [lerp(p[0], q[0], k), 0.03, lerp(p[1], q[1], k)];
}
/** Punkt auf dem Grundstück in Tischkoordinaten */
export const auf = (l: Lage, x: number, z: number): readonly [x: number, z: number] => [l.x + x * Math.cos(l.ry) + z * Math.sin(l.ry), l.z - x * Math.sin(l.ry) + z * Math.cos(l.ry)];
