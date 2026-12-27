import type { XZ } from '../../../core/path.ts';
import type { Model } from '../../model.ts';
import { C, model } from './kit.ts';
import { seamLine } from './decke.ts';
import { careLabel, ladder, patch, seam, type Height } from './strick.ts';
import { fence, mitten } from './zaun.ts';
import { lint } from './unterstand.ts';

/** Mitte des Areals am Tisch */
export const MITTE: XZ = [-262, 171];
const RX = 17, RZ = 12;
/** Umriss der Weide, lokal; Winkel 0 zeigt nach +x, wächst über −z */
const rim = (a: number): XZ => { const c = Math.cos(a), s = Math.sin(a), p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62; return [RX * p(c), -RZ * p(s)]; };
const arc = (a: number, b: number, n: number): XZ[] => Array.from({ length: n }, (_, i) => rim(a + ((b - a) * (i + 0.5)) / n));
/** Großes Gatter vorn, Türchen im Westen */
export const TOR = { x: 4, z: 12 } as const, TÜRCHEN = { x: -17, z: 1 } as const;
export const ZAUN: readonly (readonly XZ[])[] = [
  [[TOR.x + 2.45, TOR.z], ...arc(-1.15, Math.PI - 0.08, 40), [TÜRCHEN.x, TÜRCHEN.z - 0.86]],
  [[TÜRCHEN.x, TÜRCHEN.z + 0.86], ...arc(Math.PI + 0.2, Math.PI * 1.5 - 0.02, 14), [TOR.x - 2.37, TOR.z]],
];
/**
 * Alles, was auf dem Gelände aufliegt: Zaun, Nähte, Flicken, Laufmasche, Fusseln. `h` ist die Höhe am Tisch.
 * Das Modell gehört auf MITTE bei y = 0, jede Höhe steckt schon in den Punkten.
 */
export function boden(h: Height = () => 0): Model {
  const [mx, mz] = MITTE, local: Height = (x, z) => h(x + mx, z + mz), shift = (l: readonly XZ[]): XZ[] => l.map(([x, z]) => [x - mx, z - mz]);
  const fences = ZAUN.map((l, i) => fence(l, local, { seed: 3 + i * 8 }));
  const patches = [patch(-10.5, 6.5, 4.2, 3.4, 0.3, [0x9c5a68, 0x7c4152, 0xd9b98f], local), patch(11, 3.2, 3.2, 3.6, -0.25, [0x5f7f95, 0x44627a, 0xc9c3a8], local), patch(19.5, -7, 3.8, 3, 0.15, [0xc09a4c, 0x99742f, 0xe0cfa0], local)];
  // Nähte enden am Grundstück: im Norden vor dem Gleis, im Osten vor dem Weg.
  const seams = [...[-12, -11].map((k) => seamLine('längs', k, mz - 11.5, mz + 18.5)), ...[9, 10].map((k) => seamLine('quer', k, mx - 18.5, mx + 28.5))].map(shift);
  return model({
    name: 'weideboden', area: { x0: -19, x1: 29, z0: -12.3, z1: 19, top: 3 },
    base: (g) => { for (const f of fences) f.base(g); for (const p of patches) p.base(g); },
    detail: (g) => {
      for (const f of fences) f.detail(g);
      for (const p of patches) p.detail(g);
      for (const s of seams) seam(g, s, local, C.wolle, 1.4);
      ladder(g, [7.6, 4.6], [6.3, 8.6], local);
      const [tx, tz] = seamLine('quer', 10, mx + 20.4, mx + 21)[0]!;
      g.at(tx - mx, h(tx, tz) - 0.04, tz - mz + 0.05, 0.1, () => careLabel(g), 0.75);
      ([[-2, 3.2], [5.4, -1.6], [-8.4, 1.4], [11.6, -7.4], [1.2, 8.1], [-13, -4.2]] as const).forEach(([x, z], i) => lint(g, x, local(x, z), z, 0.8 + (i % 3) * 0.15, i));
      const [px, pz] = ZAUN[1]!.at(-4)!;
      mitten(g, px, local(px, pz) + 1.32, pz);
    },
  });
}
