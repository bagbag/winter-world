import { cast, C, DRY, TAU, circle, model, skein, slab, stub, surface, turn, yarn, type Surface } from './kit.ts';
import { stitches } from './strick.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';

/*
 * Der Unterstand ist eine große Wintermütze, vorn mit zwei Stricknadeln hochgestellt. Oben fehlt der Bommel:
 * Er heißt Kloß, wiegt am meisten und weidet draußen. Öffnung nach +z.
 */
const R = 4.1, TOP = 5.6, NU = 54, NV = 15;
/** Vorn hebt sich der Rand über die Schafe. `a` ist der Winkel, 0 zeigt nach +z. */
const lift = (a: number): number => { const t = Math.max(0, 1 - Math.abs(a) / 0.95); return 2.35 * t * t * (3 - 2 * t); };
const LEAN = 0.55;
/** Rand bis Spitze, dazu ein leichter Knick nach rechts */
const shell = (k: number): Surface => (u, v) => {
  const a = u * TAU - Math.PI, y0 = 0.5 + lift(a), y = y0 + (TOP - y0) * v, t = (y - 0.5) / (TOP - 0.5);
  const r = (R * Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 0.52) + 0.04) * (1 + 0.012 * Math.sin(a * 9)) + k;
  return [Math.sin(a) * r + LEAN * t * t * t, y + k * t, Math.cos(a) * r];
};
const BODY = 0xa8364f, BAND = C.creme, GOLD = C.senf, TEAL = 0x2f7478;
/** Norwegermuster, Reihe für Reihe */
const motif = (i: number, j: number): number => {
  if (j === 0 || j === 8) return GOLD;
  if (j === 1 || j === 7) return i % 2 ? BAND : BODY;
  if (j > 1 && j < 7) { const x = Math.abs((i % 9) - 4), y = Math.abs(j - 4); return x + y === 2 || x + y === 0 || (x > 3 && y === 0) ? BAND : TEAL; }
  if (j === 10) return i % 3 === 0 ? BAND : BODY;
  return j > NV - 3 ? GOLD : BODY;
};
/** Umgeschlagener Rand, gerippt */
const brim: Surface = (u, v) => {
  const a = u * TAU - Math.PI, b = v * TAU, y = 0.46 + lift(a), rib = 1 + 0.07 * (Math.round(u * 90) % 2), q = shell(0)(u, 0), out = 0.25 + Math.cos(b) * 0.27 * rib;
  return [q[0] + Math.sin(a) * (out - 0.1), y + Math.sin(b) * 0.46, q[2] + Math.cos(a) * (out - 0.1)];
};
const NEEDLES: readonly (readonly [V3, V3])[] = [[[-2.75, -0.2, 4.15], [2.5, 7.0, 0.5]], [[2.75, -0.2, 4.05], [-1.7, 7.2, 0.2]]];
const MATS = [[-2, -1.2, 0.8, C.petrol], [-0.4, -2.2, 0.85, C.senf], [1.5, -1.7, 0.75, C.flieder], [2.3, 0.1, 0.7, C.himmel], [-2.4, 0.7, 0.62, C.creme]] as const;

export const unterstand: Model = model({
  name: 'unterstand', area: { x0: -4.8, x1: 4.8, z0: -4.8, z1: 4.9, top: 7.4 },
  base: (g) => {
    surface(g, NU, NV, shell(0), BODY, { tint: motif, both: 0x7c2c40, flip: false, snow: 0.3 });
    surface(g, 90, 5, brim, GOLD, { snow: 0.35, flip: true, tint: (i) => (i % 2 ? 0xe2aa3c : 0xb47b1d) });
    for (const [a, b] of NEEDLES) {
      g.beam(a, b, 0.105, C.holzHell, { snow: 0.15 });
      g.ball(0.3, ...b, C.petrol, { snow: 0.4 }, 12);
    }
    stub(g, LEAN, TOP - 0.02, 0, 1.0, [0xc9ad82, 0xe5d3b0], 9);
    slab(g, circle(R - 0.25, 28), 0.06, 0, 0, 0, 0x8f7f63, { snow: 0, lying: true });
  },
  detail: (g) => {
    stitches(g, NU, NV, shell(0.012), (i, j) => (j < 2 || j > NV - 2 ? null : motif(i, j)), { lift: 0.06, snow: 0.2 });
    for (const [x, z, r, c] of MATS) {
      turn(g, [[r, 0.05], [r + 0.05, 0.12], [r, 0.2], [r * 0.8, 0.2], [r * 0.6, 0.13], [0, 0.12]], x, 0, z, c, { seg: 16, soft: true, snow: 0 });
      for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; g.box(0.05, 0.03, 0.16, x + Math.sin(a) * r * 0.9, 0.195, z + Math.cos(a) * r * 0.9, C.wolle, { ry: a + 1.57, snow: 0 }); }
    }
    // Futterhaufen und ein Knäuel zum Hüten
    lint(g, 0.6, 0.06, 1.1, 0.75);
    skein(g, 0.32, -1.2, 0.36, 1.5, C.beere, 4);
    yarn(g, [[-1.0, 0.1, 1.7], [-0.5, 0.09, 2.3], [0.2, 0.09, 2.1], [0.5, 0.09, 2.8]], 0.03, C.beere, { n: 12 });
    // Hängelampe: Perle an einem Faden, darunter ein halber Druckknopf als Schirm
    yarn(g, [[0.1, 5.2, 0], [0.12, 4.2, 0.1], [0.1, 3.45, 0.1]], 0.025, C.wolle, { n: 6 });
    turn(g, [[0.5, 3.12], [0.42, 3.32], [0.12, 3.46], [0, 3.46]], 0.1, 0, 0.1, C.messing, { seg: 16, snow: 0 });
    g.ball(0.17, 0.1, 3.14, 0.1, C.warm, { glow: 3.2, snow: 0 }, 9);
    // Etikett innen am Rand, lose Schlaufe außen
    g.box(0.75, 0.42, 0.02, -1.5, 1.35, -3.52, C.papier, { ry: 0.4, snow: 0 });
    yarn(g, [[4.4, 0.7, 0.7], [4.75, 0.9, 0.8], [4.85, 0.6, 1.0], [4.6, 0.4, 1.0], [4.4, 0.6, 0.9]], 0.05, GOLD, { n: 12 });
    for (const [a, b] of NEEDLES) for (const t of [0.06, 0.1]) g.ball(0.125, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, C.beere, DRY, 7);
  },
  lamps: [{ x: 0.1, y: 1.6, z: 1.4, r: 7, color: C.warm, power: 0.8 }],
  signs: [{ text: 'Unterstand\nBommel bitte abgeben', w: 1.9, h: 0.62, o: { bg: '#f0e3c6', fg: '#7a2538', px: 150 }, at: [3.35, 1.5, 4.55], ry: 0.25 }],
});
/** Fusseln, das Lieblingsfutter der Herde */
export function lint(g: Geo, x: number, y: number, z: number, k: number, seed = 0): void {
  g.at(x, y, z, seed * 1.3, () => {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + seed, r = 0.28 * Math.sqrt(i / 6), c = [0xcfc9bd, 0xb7b0c4, 0xd9cda8][i % 3]!;
      cast(g, 'fussel' + (i % 3), (q) => { q.ball(0.16, 0, 0.09, 0, c, { snow: 0, sy: 0.65 }, 5); for (let n = 0; n < 2; n++) yarn(q, [[0, 0.1, 0], [Math.sin(n * 2.1) * 0.17, 0.2, Math.cos(n * 2.1) * 0.17], [Math.sin(n * 2.1 + 0.8) * 0.26, 0.1, Math.cos(n * 2.1 + 0.8) * 0.26]], 0.012, c, { n: 3, sides: 3 }); }, Math.sin(a) * r, i === 0 ? 0.12 : 0, Math.cos(a) * r, { ry: a });
    }
  }, k);
}
