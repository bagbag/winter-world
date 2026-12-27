import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, fieldstones, gable, icicles, lampAt, lantern, logs, model, planks, shingles, snowPad, turned, windowAt } from '../bergdorf/kit.ts';
import { B, lichter, skier } from './kit.ts';

/** Einkehr am Fuß der Piste. Die Tür (+z) steht dort, wo die Skifahrer laut Simulation verschwinden; die Terrasse liegt an der Giebelseite (+x) in der Sonne. */
const W = 4.0, D = 3.3, BODEN = 0.42, WAND = 1.75, FIRST = 1.45, X = W / 2;
const quer = (g: Geo, fn: () => void): void => g.at(0, 0, 0, Math.PI / 2, fn);
/** Terrasse */
const T = { x0: X, x1: 4.75, z0: -1.75, z1: 1.9 } as const;
/** Sitzplätze der beiden Gäste */
export const GAESTE = [{ x: 3.5, z: -0.62, ry: 0 }, { x: 3.5, z: 0.92, ry: Math.PI }] as const;

function base(g: Geo): void {
  g.box(W + 0.12, BODEN + 0.5, D + 0.12, 0, -0.5, 0, C.stein);
  g.box(W - 0.16, WAND, D - 0.16, 0, BODEN, 0, C.holz, DRY);
  quer(g, () => {
    // Von hier aus läuft der First entlang z; +z ist der Giebel zur Terrasse.
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) g.box((D - 0.1) * (1 - (k + 0.4) / 4), FIRST / 4 + 0.01, 0.12, 0, BODEN + WAND + (k * FIRST) / 4 - 0.02, s * (X - 0.12), k % 2 ? C.holz : 0x6e4a30, DRY);
    gable(g, D + 1.3, W + 1.0, FIRST + 0.42, BODEN + WAND - 0.36, 0, C.schindel, { t: 0.11, snow2: 0.34, snow: 0.2 });
    // Balkon unterm Giebel
    g.box(2.2, 0.08, 0.55, 0, BODEN + WAND - 0.02, X + 0.22, C.holzDunkel);
    g.box(2.2, 0.07, 0.06, 0, BODEN + WAND + 0.46, X + 0.46, C.holzDunkel);
  });
  g.box(0.5, 1.5, 0.5, -0.9, BODEN + WAND + 0.75, -0.5, C.stein).box(0.62, 0.1, 0.62, -0.9, BODEN + WAND + 2.25, -0.5, C.steinDunkel);
  // Terrasse
  g.box(T.x1 - T.x0, 0.12, T.z1 - T.z0, (T.x0 + T.x1) / 2, 0.1, (T.z0 + T.z1) / 2, B.bohleDunkel, { snow: 0.3 });
  for (const z of [T.z0 + 0.1, T.z1 - 0.1]) g.box(0.1, 2.5, 0.1, T.x1 - 0.1, -0.1, z, C.holzDunkel);
  // Tisch und Bänke
  g.box(0.75, 0.07, 1.5, 3.5, 0.82, 0.15, C.holzHell, { snow: 0.2 });
  for (const s of [-1, 1]) g.box(0.1, 0.6, 0.6, 3.5, 0.22, 0.15 + s * 0.45, C.holzDunkel, DRY);
  for (const q of GAESTE) g.box(0.8, 0.07, 0.3, 3.5, 0.5, q.z, C.holzHell, { snow: 0.3 }).box(0.6, 0.3, 0.08, 3.5, 0.2, q.z, C.holzDunkel, DRY);
}
function detail(g: Geo): void {
  g.at(-X - 0.06, -0.04, D / 2 + 0.07, 0, () => fieldstones(g, W + 0.12, BODEN, 21));
  g.at(X + 0.07, 0.2, D / 2 + 0.06, Math.PI / 2, () => fieldstones(g, D + 0.12, BODEN - 0.22, 23));
  // Blockwände mit überstehenden Köpfen
  for (let i = 0; i < 12; i++) {
    const y = BODEN + 0.08 + i * 0.142, c = [0x7a5236, 0x6a4830, 0x8a5c3c][i % 3]!;
    for (const s of [-1, 1]) {
      if (s < 0 || y > BODEN + 1.4) g.beam([-X - 0.16, y, s * (D / 2 - 0.06)], [X + 0.16, y, s * (D / 2 - 0.06)], 0.075, c, { snow: 0.15 });
      else for (const [a, b] of [[-X - 0.16, -0.42], [0.42, X + 0.16]] as const) g.beam([a, y, D / 2 - 0.06], [b, y, D / 2 - 0.06], 0.075, c, { snow: 0.15 });
      g.beam([s * (X - 0.06), y + 0.07, -D / 2 - 0.16], [s * (X - 0.06), y + 0.07, D / 2 + 0.16], 0.075, c, { snow: 0.15 });
    }
  }
  quer(g, () => {
    shingles(g, D + 1.3, W + 1.0, FIRST + 0.42, BODEN + WAND - 0.36, 0, [C.schindel, 0x7d6755, 0x5e4c3e]);
    for (let i = 0; i < 12; i++) g.box(0.13, 0.4, 0.03, -1.0 + i * 0.182, BODEN + WAND + 0.06, X + 0.47, i % 2 ? C.holzHell : B.rot, DRY);
    // Gekreuzte Ski statt Geweih
    for (const s of [-1, 1]) g.box(0.09, 1.25, 0.03, 0, BODEN + WAND + 0.72, X + 0.06, s < 0 ? 0xc8302a : 0xd9a83a, { rz: s * 0.75, snow: 0 });
    g.ball(0.09, 0, BODEN + WAND + 1.35, X + 0.1, C.messing, DRY, 8);
    for (const s of [-1, 1]) lichter(g, [0, BODEN + WAND + FIRST - 0.04, X + 0.56], [s * (D / 2 + 0.6), BODEN + WAND - 0.38, X + 0.56], 9, 0.05);
  });
  icicles(g, [-X, BODEN + WAND - 0.42, D / 2 + 0.6], [X, BODEN + WAND - 0.42, D / 2 + 0.6], 13, 0.34, 6);
  // Tür zur Piste
  planks(g, 0.72, 1.38, -0.36, BODEN - 0.02, D / 2 + 0.03, [B.gruen, 0x3f7059], { upright: true, size: 0.145, d: 0.06, snow: 0 });
  for (const s of [-1, 1]) g.box(0.1, 1.5, 0.12, s * 0.42, BODEN - 0.04, D / 2 + 0.02, C.holzDunkel, DRY);
  g.box(0.98, 0.12, 0.16, 0, BODEN + 1.4, D / 2 + 0.03, C.holzDunkel, DRY).torus(0.17, 0.045, 0, BODEN + 0.95, D / 2 + 0.09, C.tanne, DRY).ball(0.04, 0, BODEN + 0.8, D / 2 + 0.13, 0xc8302a, DRY, 6).ball(0.03, 0.27, BODEN + 0.62, D / 2 + 0.09, C.messing, DRY, 6);
  lantern(g, 0.66, BODEN + 1.4, D / 2 + 0.16);
  // Skiständer neben der Tür: was drinsteht, gehört selten zusammen
  g.beam([-1.75, BODEN + 0.55, D / 2 + 0.34], [-0.6, BODEN + 0.55, D / 2 + 0.34], 0.035, C.holzDunkel, DRY);
  ([0xc8302a, 0x3f78b8, 0xd9a83a, 0x3f9a62] as const).forEach((c, i) => skier(g, -1.65 + i * 0.29, 0.1, D / 2 + 0.3, c, { rx: -0.08, rz: i === 2 ? 0.12 : 0 }));
  // Terrasse: Bohlen, Geländer, Schirm, Liegestühle, Kesselbar
  for (let i = 0; i < 15; i++) g.box(T.x1 - T.x0 - 0.02, 0.02, 0.21, (T.x0 + T.x1) / 2, 0.215, T.z0 + 0.13 + i * 0.243, i % 3 ? B.bohle : 0x7a5638, { snow: 0.25 });
  g.beam([T.x1 - 0.1, 0.85, T.z0 + 0.1], [T.x1 - 0.1, 0.85, T.z1 - 0.1], 0.04, C.holzDunkel);
  for (let i = 0; i < 17; i++) g.box(0.03, 0.5, 0.1, T.x1 - 0.1, 0.28, T.z0 + 0.3 + i * 0.19, i % 2 ? C.holzHell : B.rot, DRY);
  lichter(g, [T.x1 - 0.1, 2.36, T.z0 + 0.1], [T.x1 - 0.1, 2.36, T.z1 - 0.1], 10, 0.22);
  for (const z of [T.z0 + 0.1, T.z1 - 0.1]) lichter(g, [X + 0.6, BODEN + WAND + 0.1, z], [T.x1 - 0.1, 2.36, z], 7, 0.12);
  // Germknödel mit Mohn, zwei Becher, Speisekarte
  g.cyl(0.16, 0.13, 0.03, 3.45, 0.89, -0.05, B.creme, DRY, 12).ball(0.11, 3.45, 0.94, -0.05, 0xf4ead6, { sy: 0.7, snow: 0 }, 9);
  for (let i = 0; i < 9; i++) g.ball(0.01, 3.45 + Math.cos(i * 2.4) * 0.05, 1.01, -0.05 + Math.sin(i * 2.4) * 0.05, C.eisen, DRY, 4);
  for (const [x, z] of [[3.3, 0.42], [3.68, -0.2], [3.7, 0.6]] as const) g.cyl(0.05, 0.042, 0.11, x, 0.89, z, 0xb5342f, DRY, 9).torus(0.03, 0.01, x + 0.055, 0.945, z, 0xb5342f, DRY);
  g.at(2.55, 0.22, -1.2, 0, () => { turned(g, [[0.18, 0], [0.26, 0.2], [0.27, 0.36], [0.24, 0.38]], 0, 0.42, 0, C.kupfer, DRY, 14); g.cyl(0.22, 0.22, 0.02, 0, 0.74, 0, 0x7a1f2a, { snow: 0, glow: 0.4 }, 14); for (let i = 0; i < 3; i++) g.beam([Math.cos(i * 2.1) * 0.2, 0.44, Math.sin(i * 2.1) * 0.2], [Math.cos(i * 2.1) * 0.3, 0, Math.sin(i * 2.1) * 0.3], 0.022, C.eisen, DRY); logs(g, 0.34, 0.16, 0.26, -0.17, 0, 0, 5, 0.05); g.ball(0.1, 0, 0.17, 0.06, C.glut, { glow: -2.2, snow: 0 }, 7); });
  for (const [z, c] of [[-0.2, 0xc8302a], [0.55, 0x3f78b8]] as const) g.at(4.3, 0.22, z, 1.5, () => {
    for (let k = 0; k < 4; k++) { g.beam([-0.21 + k * 0.14, 0.22, 0.4], [-0.21 + k * 0.14, 0.3, 0.02], 0.045, k % 2 ? B.creme : c, DRY); g.beam([-0.21 + k * 0.14, 0.3, 0.02], [-0.21 + k * 0.14, 0.82, -0.36], 0.045, k % 2 ? B.creme : c, DRY); }
    for (const s of [-1, 1]) g.beam([s * 0.3, 0, -0.3], [s * 0.3, 0.26, 0.45], 0.022, C.holzHell, DRY).beam([s * 0.3, 0, 0.3], [s * 0.3, 0.84, -0.4], 0.022, C.holzHell, DRY);
  });
  logs(g, 1.5, 0.8, 0.36, -0.75, 0.0, -D / 2 - 0.3, 8);
  snowPad(g, 0.6, 0.6, 0.14, -0.9, BODEN + WAND + 2.35, -0.5, { n: 10 });
  snowPad(g, 1.4, 0.9, 0.3, -2.7, -0.1, -0.6, { seed: 6 });
}
export const huette: Model = model<void>({
  name: 'skihütte',
  area: { x0: -3.4, x1: 4.8, z0: -2.3, z1: 2.4, top: 5 },
  base, detail,
  lamps: [lampAt(0.4, 1.8, D / 2 + 0.9, 4.6, 0.75), lampAt(3.4, 2.1, 0.2, 4.2, 0.85), lampAt(2.55, 0.6, -1.2, 1.7, 0.5, C.feuer)],
  windows: [
    ...[-1.3, 1.25].map((x) => windowAt(x, BODEN + 0.92, D / 2 + 0.04, 0, 0.78, 0.72, x < 0 ? 4 : 2)),
    ...[-0.85, 0.85].map((z) => windowAt(X + 0.04, BODEN + 0.92, z, Math.PI / 2, 0.86, 0.76, z < 0 ? 6 : 1)),
  ],
  signs: [
    { text: 'Zum Einkehrschwung', w: 2.0, h: 0.3, at: [X + 0.76, BODEN + WAND + 0.24, 0], ry: Math.PI / 2, o: { bg: '#4a2f20', fg: '#f6d98a', font: '"UnifrakturCook"', px: 170 } },
    { text: 'Germknödel\nsolange Mehl da ist', w: 0.62, h: 0.34, at: [T.x1 - 0.04, 0.58, 1.35], ry: Math.PI / 2, o: { bg: '#26312b', fg: '#f3e6c4', px: 240 } },
  ],
  smokes: [[-0.9, BODEN + WAND + 2.6, -0.5]],
});
