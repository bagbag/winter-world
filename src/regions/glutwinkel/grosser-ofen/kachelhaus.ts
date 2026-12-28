import type { Model } from '../../model.ts';
import { KACHELHAUS } from '../lage.ts';
import { C, DRY, pipe, route, spin, windowAt } from './kit.ts';

/** Kachelhaus: ein alter Kachelofen, in dem jetzt die Nachtschicht schläft. Die Ofentür ist die Haustür. */
const S = 0.84, N = 5, W = S * N, FOOT = 0.4, TOP = FOOT + W, F = W / 2;
const GLAZE = [0x3f7d6c, 0x4a8a76, 0x38705f, 0x5a9a80];
/** Fenster sitzen, wo eine Kachel fehlt: Spalte und Reihe von links unten */
const PANES: Readonly<Record<number, readonly (readonly [col: number, row: number])[]>> = { 0: [[0, 1], [4, 1], [1, 3], [3, 3]], 1: [[1, 1], [3, 3]], 3: [[3, 1], [1, 3]] };
const at = (i: number): number => (i - (N - 1) / 2) * S;

export const kachelhaus: Model = {
  name: 'Kachelhaus',
  area: { x0: -KACHELHAUS.w / 2, x1: KACHELHAUS.w / 2, z0: -KACHELHAUS.d / 2, z1: KACHELHAUS.d / 2 + 0.7, top: 9 },
  base: (g) => {
    g.box(W + 0.4, FOOT + 0.1, W + 0.4, 0, -0.1, 0, C.ziegel, { snow: 0.3, stuff: 'mauer' });
    g.box(W - 0.1, W, W - 0.1, 0, FOOT, 0, C.creme, DRY);
    for (let side = 0; side < 4; side++) g.at(0, 0, 0, (side * Math.PI) / 2, () => {
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        if (side === 0 && i === 2 && j < 2) continue;
        const pane = PANES[side]?.some(([a, b]) => a === i && b === j);
        g.box(S - 0.06, S - 0.06 - (side % 2) * 0.008, 0.12, at(i), FOOT + j * S + 0.03 + (side % 2) * 0.004, F - 0.01, pane ? C.creme : GLAZE[(i * 3 + j * 5 + side) % 4]!, { snow: 0, glow: 0.02 });
      }
    });
    // Gesims, Krone mit Warmhaltefach, Kochplatte als Dach
    g.box(W + 0.5, 0.22, W + 0.5, 0, TOP, 0, GLAZE[2]!, { snow: 0.7 });
    g.box(W - 0.7, 0.95, W - 0.7, 0, TOP + 0.22, 0, GLAZE[1]!, DRY);
    g.box(W - 0.3, 0.18, W - 0.3, 0, TOP + 1.17, 0, C.eisen, { snow: 0.8 });
    for (const s of [-1, 1]) g.box(0.95, 0.5, 0.06, s * 0.8, TOP + 0.42, W / 2 - 0.35, C.messing, DRY);
    // Ofenrohr mit Knie, daneben der Kessel: Er pfeift um sechs, dann ist Feierabend.
    const y = TOP + 1.35;
    pipe(g, route([[1, y - 0.1, -1], [1, y + 1.7, -1], [1.7, y + 1.9, -1]], 0.4, 1), 0.27, C.eisen, { seg: 9, caps: true, snow: 0.4 });
    spin(g, [[0.52, 0], [0.62, 0.18], [0.5, 0.6], [0.2, 0.74], [0.08, 0.76], [0.08, 0.9], [0, 0.92]], C.rot, { at: [-0.7, y, 0.4], seg: 14, soft: true, snow: 0.3 });
    g.beam([-0.2, y + 0.25, 0.4], [0.2, y + 0.62, 0.4], 0.08, C.rot, { snow: 0.2 });
    g.torus(0.36, 0.04, -0.7, y + 0.78, 0.4, C.holzDunkel, DRY);
    // Haustür aus Gusseisen
    g.box(S + 0.1, 1.72, 0.1, 0, FOOT - 0.02, F + 0.004, 0x2e3238, DRY);
    g.box(S - 0.14, 1.5, 0.08, 0, FOOT, F + 0.05, 0x4c555c, DRY);
    for (const h of [0.35, 1.2]) g.box(0.3, 0.09, 0.06, -0.24, FOOT + h, F + 0.1, C.messing, DRY);
    g.ball(0.06, 0.24, FOOT + 0.75, F + 0.12, C.messing, DRY, 6);
    g.box(1.2, 0.22, 0.42, 0, -0.02, F + 0.4, C.ziegel, { snow: 0.2 });
    // Ofenbank: warm, weil dahinter noch immer jemand heizt
    g.box(1.35, 0.1, 0.5, 1.42, 0.4, F + 0.42, C.holz, DRY);
    for (const x of [0.9, 1.94]) g.box(0.14, 0.42, 0.42, x, -0.02, F + 0.42, GLAZE[0]!, DRY);
  },
  detail: () => {}, parts: [], pose: () => ({}),
  lamps: [{ x: 0, y: 2.4, z: F + 1, r: 5, color: C.warm, power: 0.6 }],
  windows: Object.entries(PANES).flatMap(([side, l]) => l.map(([i, j], k) => {
    const a = (Number(side) * Math.PI) / 2, x = at(i), z = F + 0.06;
    return windowAt(x * Math.cos(a) + z * Math.sin(a), FOOT + (j + 0.5) * S, -x * Math.sin(a) + z * Math.cos(a), a, 0.58, 0.58, [2, 5, 3, 1][k]!);
  })),
  signs: [{ text: 'Leise. Nachtschicht schläft', w: 2.5, h: 0.28, o: { bg: '#f0e2c4', fg: '#3a2a1c', px: 130 }, at: [0, FOOT + 2.14, F + 0.08], ry: 0 }],
  smokes: [[1.75, TOP + 3.35, -1]],
};
