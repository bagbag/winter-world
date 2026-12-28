import type { Geo } from '../../../view/geo.ts';
import type { Draw } from '../../contract.ts';
import { WARE } from '../../model.ts';

/* Der lange Schal von Mutter Masche, wie Schneemann und Pinzette ihn tragen: rot mit hellen Streifen, einer je Schaf. */
const ROT = WARE.band, DUNKEL = 0x9c2320, HELL = 0xf2e6cf, STOFF = { snow: 0.02, stuff: 'stoff' } as const;
type P3 = readonly [x: number, y: number, z: number];
/** Bahn durch die Punkte, `w` breit und `d` dick, am Ende Fransen */
function bahn(g: Geo, pts: readonly P3[], w: number, d: number): void {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz), rx = Math.atan2(-dz, -dy);
    // Der Streifen liegt mitten auf jedem Stück und steht etwas vor.
    for (const [from, to, color, thick] of [[-0.02, 1.02, ROT, d], [0.42, 0.7, HELL, d * 1.1], [0.34, 0.42, DUNKEL, d * 1.06]] as const) {
      const h = (to - from) * l, m = (from + to) / 2, c: P3 = [a[0] + (b[0] - a[0]) * m, a[1] + dy * m, a[2] + dz * m];
      g.box(w * (thick / d) ** 0.15, h, thick, c[0], c[1] - h / 2, c[2], color, { ...STOFF, rx });
    }
  }
  const e = pts.at(-1)!, v = pts.at(-2)!, l = Math.hypot(e[1] - v[1], e[2] - v[2]), k = (0.3 * w) / l;
  for (let i = 0; i < 6; i++) {
    const x = e[0] + (i / 5 - 0.5) * w * 0.9;
    g.beam([x, e[1], e[2]], [x + (i % 2 ? 0.02 : -0.02) * w, e[1] + (e[1] - v[1]) * k, e[2] + (e[2] - v[2]) * k], w * 0.05, i % 2 ? HELL : ROT, { snow: 0.08 });
  }
}

/** Im Maß des Schneemanns: zwei Lagen um den Hals, ein Ende vorn, das andere liegt noch ein Stück im Schnee. */
export const amSchneemann: Draw = (g) => {
  for (const [y, r, c] of [[1.6, 0.4, ROT], [1.72, 0.36, DUNKEL]] as const) g.torus(r, 0.105, 0, y, 0, c, { ...STOFF, rx: Math.PI / 2 });
  bahn(g, [[0.2, 1.62, 0.42], [0.21, 1.35, 0.55], [0.22, 1.05, 0.56], [0.22, 0.75, 0.68]], 0.21, 0.05);
  bahn(g, [[-0.16, 1.62, 0.42], [-0.18, 1.3, 0.56], [-0.2, 0.95, 0.6], [-0.22, 0.6, 0.74], [-0.24, 0.24, 0.76], [-0.25, 0.09, 0.98], [-0.26, 0.08, 1.4], [-0.28, 0.08, 1.82]], 0.21, 0.05);
};
/** Um beide Schenkel des Großen Dings, auf halber Höhe */
export const amDing: Draw = (g) => {
  for (const [y, k, c] of [[4.75, 1.04, ROT], [5.12, 1, DUNKEL], [5.47, 0.96, ROT]] as const) g.torus(0.95 * k, 0.21, 0, y, 0, c, { ...STOFF, rx: Math.PI / 2, sz: 1, sy: 0.46 });
  bahn(g, [[0.35, 5, 0.52], [0.37, 4.3, 0.62], [0.38, 3.6, 0.6], [0.4, 2.9, 0.66], [0.4, 2.25, 0.64]], 0.62, 0.13);
  bahn(g, [[-0.35, 5, 0.52], [-0.38, 4.35, 0.66], [-0.4, 3.75, 0.62]], 0.62, 0.13);
};
