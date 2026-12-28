import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import type { Model, WindowSpot } from '../../model.ts';
import { SCHACHTEL, SECHSERPACK } from '../lage.ts';
import { LEITER } from './gang.ts';
import { DRY, F, bauble, turned } from './kit.ts';

/** Wohnhäuser der Glasleute: die Schachtel, in der einmal sechs Kugeln lagen, und ein Sechserpack am Lager. */
const pane = (x: number, y: number, z: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeTranslation(x, y, z), w, h, kind });
const still = { parts: [], pose: () => ({}), detail: () => {} } as const;

/* Drei Fächer breit, zwei hoch. Unten in der Mitte ist die Tür, rechts unten liegt die Kugel, die beim Auspacken übrig blieb. */
const W = 4.9, D = 3.6, H = 4, FRONT = D / 2, CELL = W / 3, ROW = 1.85;
const FACH: readonly (readonly [col: number, row: number, kind: number])[] = [[-1, 0, 4], [-1, 1, 5], [0, 1, 0], [1, 1, 3]];
const HINTEN = [-1.35, 1.35] as const;
export const schachtel: Model = {
  ...still, name: 'Kugelschachtel',
  area: { x0: -SCHACHTEL.w / 2, x1: SCHACHTEL.w / 2, z0: -SCHACHTEL.d / 2, z1: SCHACHTEL.d / 2 + 0.5, top: 6.6 },
  base: (g) => {
    g.box(W, H, D - 0.5, 0, 0, -0.25, 0x8c2a34, { snow: 0 });
    // Stege zwischen den Fächern, dahinter Seidenpapier
    g.box(W - 0.1, H - 0.1, 0.04, 0, 0.05, FRONT - 0.475, F.kreme, DRY);
    for (const x of [-1.5, -0.5, 0.5, 1.5]) g.box(0.12, H, 0.5, x * CELL * 0.985, 0, FRONT - 0.25, 0xa8343e, DRY);
    for (const y of [0, ROW, ROW * 2]) g.box(W, 0.12, 0.5, 0, y, FRONT - 0.25, 0xa8343e, { snow: 0 });
    for (const [c, r] of FACH) g.box(1.26, 1.36, 0.1, c * CELL, r * ROW + 0.3, FRONT - 0.42, F.holzHell, DRY);
    // Tür mit Kugel als Knauf
    g.box(1.02, 1.6, 0.1, 0, 0.1, FRONT - 0.42, F.holzDunkel, DRY);
    g.box(0.84, 1.48, 0.08, 0, 0.1, FRONT - 0.36, 0x3f7a58, DRY);
    g.ball(0.07, 0.28, 0.8, FRONT - 0.28, F.gold, DRY, 7);
    g.box(1.3, 0.12, 0.5, 0, -0.02, FRONT + 0.2, F.pappe, { snow: 0.3 });
    bauble(g, 0.55, CELL, 0.68, FRONT - 0.1, F.gold, DRY, 14);
    // Rückseite: zwei Fenster in der Pappe und ein Goldband rundum, auf den Seiten bis unter den Deckel
    for (const x of HINTEN) g.box(1.16, 1.36, 0.08, x, ROW + 0.3, -D / 2 - 0.02, F.holzHell, DRY);
    g.box(0.3, H - 0.2, 0.05, 0, 0, -D / 2 - 0.01, F.gold, DRY);
    for (const s of [-1, 1]) g.box(0.05, H - 0.2, 0.3, s * (W / 2 + 0.01), 0, -0.25, F.gold, DRY);
    // Deckel, nicht ganz gerade aufgesetzt
    g.box(W + 0.34, 0.85, D + 0.34, 0, H - 0.28, 0, 0xa8343e, { rz: 0.035, snow: 0.9 });
    g.box(W + 0.38, 0.16, D + 0.38, 0, H - 0.1, 0, F.gold, { rz: 0.035, snow: 0.2 });
    // Schornstein: die Kappe einer Kugel samt Öse
    turned(g, [[0.44, 0], [0.4, 0.75], [0.16, 0.86], [0.16, 1.05], [0, 1.05]], -1.4, H + 0.5, -0.7, F.gold, { snow: 0.3 }, 12);
    g.torus(0.3, 0.05, -1.4, H + 1.75, -0.7, F.gold, { snow: 0.2 });
  },
  windows: [
    ...FACH.map(([c, r, kind]) => pane(c * CELL, r * ROW + 0.98, FRONT - 0.35, 1.08, 1.18, kind)),
    ...HINTEN.map((x, i): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, ROW + 0.98, -D / 2 - 0.07), w: 0.98, h: 1.18, kind: 3 + i })),
  ],
  lamps: [{ x: 0, y: 2, z: FRONT + 1, r: 5, color: F.warm, power: 0.6 }],
  signs: [{ text: 'Vorsicht, Glas', w: 2.4, h: 0.42, o: { bg: '#f3e6cc', fg: '#8c2a22', px: 120 }, at: [0.1, H + 0.32, FRONT + 0.2], ry: 0 }, { text: 'Vorsicht, Glas', w: 2.4, h: 0.42, o: { bg: '#f3e6cc', fg: '#8c2a22', px: 120 }, at: [0, 1.1, -D / 2 - 0.05], ry: Math.PI }],
  smokes: [[-1.4, H + 1.9, -0.7]],
};

const P = 1.3, RIM = 1.42, BAUCH = P / 2 + 0.68;
const CUPS = [-1, 0, 1].flatMap((i) => [-0.5, 0.5].map((k) => [i * P, k * P] as const));
export const sechserpack: Model = {
  ...still, name: 'Sechserpack',
  area: { x0: -SECHSERPACK.w / 2, x1: SECHSERPACK.w / 2, z0: -SECHSERPACK.d / 2, z1: SECHSERPACK.d / 2 + 0.7, top: 3.6 },
  base: (g) => {
    g.box(P * 3 - 0.2, RIM - 0.006, P * 2 - 0.3, 0, 0, 0, F.pappeDunkel, DRY);
    for (const [x, z] of CUPS) {
      g.cyl(0.68, 0.48, RIM, x, 0, z, F.pappe, { snow: 0.3 }, 12);
      g.cyl(0.42, 0.66, 0.8, x, RIM + 0.08, z, F.pappe, { snow: 1 }, 12);
    }
    g.box(P * 3 + 0.24, 0.12, P * 2 + 0.24, 0, RIM - 0.02, 0, F.pappeDunkel, { snow: 0.8 });
    // Tür und Fenster stehen als Gauben vor den Näpfen.
    g.box(0.92, RIM - 0.02, 0.5, 0, 0, BAUCH - 0.24, F.pappe, DRY);
    g.box(0.72, 1.28, 0.06, 0, 0.02, BAUCH + 0.02, F.gruen, DRY);
    g.ball(0.05, 0.24, 0.65, BAUCH + 0.07, F.gold, DRY, 6);
    for (const s of [-1, 1]) g.box(0.78, 0.74, 0.4, s * P, 0.58, BAUCH - 0.19, F.pappe, DRY);
    // Schornstein: ein Fingerhut
    g.cyl(0.24, 0.3, 0.7, P, RIM + 0.8, -P / 2, F.stahl, { snow: 0.3 }, 10);
    g.box(1.2, 0.1, 0.44, P, 0.4, BAUCH + 0.42, F.holz, { snow: 0 });
    for (const x of [-0.45, 0.45]) g.box(0.12, 0.42, 0.38, P + x, -0.02, BAUCH + 0.42, F.holzDunkel, DRY);
  },
  windows: [pane(-P, 0.95, BAUCH + 0.03, 0.6, 0.56, 2), pane(P, 0.95, BAUCH + 0.03, 0.6, 0.56, 5)],
  lamps: [{ x: 0, y: 1.6, z: BAUCH + 1, r: 4, color: F.warm, power: 0.5 }],
  signs: [], smokes: [[P, RIM + 1.6, -P / 2]],
};

/** Stehleiter der Laternenputzer: Fuß unten, wer oben steht, schaut nach +z. */
export function leiter(g: Geo): void {
  g.snow = 0;
  for (const s of [-1, 1]) {
    g.beam([s * 0.24, 0, -0.42], [s * 0.18, LEITER - 0.04, -0.12], 0.035, F.holzHell);
    g.beam([s * 0.24, 0, 0.4], [s * 0.18, LEITER - 0.04, 0.14], 0.035, F.holz);
  }
  for (let i = 1; i < 5; i++) g.box(0.44 - i * 0.02, 0.05, 0.12, 0, i * 0.27, -0.42 + i * 0.058, F.holzHell);
  g.box(0.44, 0.06, 0.36, 0, LEITER - 0.06, 0, F.rot);
}
