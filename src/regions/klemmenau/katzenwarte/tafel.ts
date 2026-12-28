import type { Model } from '../../model.ts';
import { C, DRY, bild, dreh, kreis, pfötchen, zug, type P2 } from './kit.ts';

/** Warntafel: null bis vier Pfoten. Eine Büroklammer zeigt den Stand, bei vier Pfoten blinkt die Diode. */
export type TafelState = { /** 0…4, Zwischenwerte beim Verstellen */ readonly stufe: number; readonly blinkt: boolean };
const W = 3.3, U = 1.25, REIHE = 0.86;
const FARBE = [0x7f9fb5, 0x5f9a78, 0xe3b93e, 0xe08a35, 0xcf3d30];
const mitte = (i: number) => U + 0.52 + i * REIHE;

export const warntafel: Model<TafelState> = {
  name: 'Warntafel in Pfotenstufen',
  area: { x0: -2.2, x1: 2.4, z0: -0.7, z1: 0.8, top: 7.2 },
  base: (g) => {
    // Zwei Bananenstecker als Pfosten
    for (const s of [-1, 1]) {
      g.cyl(0.13, 0.13, 6, s * (W / 2 + 0.12), 0, 0, C.stahl, DRY, 10);
      g.cyl(0.22, 0.26, 1.3, s * (W / 2 + 0.12), 0, 0, s < 0 ? C.rot : C.schwarz, { snow: 0.2 }, 12);
    }
    g.box(W, 5 * REIHE + 0.36, 0.16, 0, U - 0.1, 0, C.creme, DRY);
    for (let i = 0; i < 5; i++) g.box(W - 0.2, REIHE - 0.08, 0.05, 0, U + 0.13 + i * REIHE, 0.09, FARBE[i]!, { snow: 0, glow: 0.12 });
    // Rückseite: Rahmen und Streben aus Holz
    for (const s of [-1, 1]) g.box(0.16, 5 * REIHE + 0.35, 0.09, s * (W / 2 - 0.085), U - 0.095, -0.12, C.holz, DRY);
    for (const y of [U - 0.095, U + 2.5 * REIHE, U + 5 * REIHE + 0.08]) g.box(W - 0.32, 0.18, 0.09, 0, y, -0.12, C.holz, DRY);
    for (const [a, b] of [[U + 0.08, U + 2.5 * REIHE], [U + 5 * REIHE + 0.08, U + 2.5 * REIHE + 0.18]] as const) g.beam([-W / 2 + 0.2, a, -0.12], [W / 2 - 0.2, b, -0.12], 0.05, C.holz, DRY);
    g.roof(W + 0.9, 0.55, 1, 0, U + 5 * REIHE + 0.72, 0, C.rot, { snow: 1 });
    g.box(W + 0.3, 0.52, 0.2, 0, U + 5 * REIHE + 0.24, 0, C.platine, DRY);
  },
  detail: (g) => {
    for (let i = 1; i < 5; i++) for (let k = 0; k < i; k++) pfötchen(g, (k - (i - 1) / 2) * 0.72, mitte(i) + 0.0, 0.125, 0.22, C.creme, { glow: 0.12 });
    // Null Pfoten: Sie schläft
    bild(g, kreis(0.46, -0.1, -0.06, 18, 0.23), 0, mitte(0), 0.122, C.fell, { glow: 0.1 });
    bild(g, kreis(0.2, 0.36, -0.04, 14, 0.18), 0, mitte(0), 0.126, C.fell, { glow: 0.1 });
    for (const s of [-1, 1]) bild(g, [[0.36 + s * 0.16 - 0.06, 0.06], [0.36 + s * 0.16 + 0.06, 0.06], [0.36 + s * 0.15, 0.22]], 0, mitte(0), 0.127, C.fell, { glow: 0.1 });
    bild(g, [[0.27, -0.05], [0.33, -0.08], [0.33, -0.06], [0.27, -0.03]], 0, mitte(0), 0.13, C.schwarz);
    bild(g, [[0.39, -0.08], [0.45, -0.05], [0.45, -0.03], [0.39, -0.06]], 0, mitte(0), 0.13, C.schwarz);
    for (let i = 0; i < 2; i++) {
      const x = 0.78 + i * 0.26, y = 0.06 + i * 0.12, k = 0.075 + i * 0.025, z: P2[] = [[-k, k], [k, k], [-k, -k], [k, -k]];
      for (const [a, b] of [[0, 1], [1, 2], [2, 3]] as const) g.beam([x + z[a]![0], mitte(0) + y + z[a]![1], 0.13], [x + z[b]![0], mitte(0) + y + z[b]![1], 0.13], 0.02, C.creme, DRY);
    }
    // Schrauben, Zeigerstange, Giebelbild, Futterkasten für die Zeitung
    for (const x of [-1, 1]) for (const y of [U + 0.02, U + 5 * REIHE + 0.15]) g.cyl(0.07, 0.07, 0.05, x * (W / 2 - 0.12), y - 0.02, 0.1, C.messing, { rx: Math.PI / 2, snow: 0 }, 8);
    g.cyl(0.03, 0.03, 5 * REIHE + 0.1, W / 2 + 0.36, U + 0.05, 0.12, C.messing, DRY, 6);
    for (const y of [U + 0.05, U + 5 * REIHE + 0.12]) g.beam([W / 2 + 0.1, y, 0], [W / 2 + 0.36, y, 0.12], 0.035, C.messing, DRY);
    for (let i = 0; i < 9; i++) g.cone(0.04, -0.14 - ((i * 5) % 4) * 0.07, (i - 4) * 0.46, U + 5 * REIHE + 0.73, 0.5, 0xcfe3f2, DRY, 5);
    g.box(0.72, 0.5, 0.3, -0.7, 0.55, 0.05, 0x35506b, DRY);
    g.box(0.5, 0.3, 0.05, -0.7, 0.92, 0.02, C.papier, { snow: 0, rz: 0.06 });
    // Kreide und Schwamm am Faden
    zug(g, [[1.2, U - 0.1, 0.1], [1.24, U - 0.4, 0.14]], 0.012, C.creme);
    g.cyl(0.04, 0.04, 0.2, 1.24, U - 0.6, 0.14, C.creme, DRY, 7);
  },
  parts: [
    {
      name: 'zeiger', at: [W / 2 + 0.36, mitte(0), 0.14],
      draw: (g) => {
        // Büroklammer, die über den Tafelrand greift
        zug(g, [[0.1, 0.16, 0], [-0.95, 0.16, 0], [-1.1, 0.02, 0.02], [-0.95, -0.14, 0.02], [-0.12, -0.14, 0.02], [0, -0.04, 0.03], [-0.12, 0.06, 0.03], [-0.8, 0.06, 0.03]], 0.035, C.stahl);
        g.ball(0.15, 0.06, 0.02, 0, C.rot, DRY, 10);
      },
    },
    { name: 'diode', at: [0, U + 5 * REIHE + 1.2, 0], draw: (g) => diode(g, 0xb03a30, 0.02) },
    { name: 'blitz', at: [0, U + 5 * REIHE + 1.2, 0], draw: (g) => diode(g, 0xff5a40, -2.4) },
  ],
  pose: (s) => ({ zeiger: { y: s.stufe * REIHE }, diode: { show: !s.blinkt }, blitz: { show: s.blinkt } }),
  lamps: [{ x: 0, y: 3, z: 1, r: 3.6, color: 0xffd09a, power: 0.45 }],
  windows: [], smokes: [],
  signs: [{ text: 'KATZENLAGE', w: 2.5, h: 0.42, o: { bg: '#1f5a44', fg: '#f3e6c4', px: 128, border: '' }, at: [0, U + 5 * REIHE + 0.5, 0.115], ry: 0 }, { text: 'Von hinten schläft sie immer', w: 2.2, h: 0.36, o: { bg: '#f5ecd8', fg: '#573622', px: 110 }, at: [0, U + 3.4 * REIHE, -0.19], ry: Math.PI }],
};
function diode(g: Parameters<Model['base']>[0], farbe: number, glow: number): void {
  g.cyl(0.3, 0.3, 0.09, 0, 0, 0, farbe, { snow: 0, glow }, 14);
  g.add(dreh([[0.24, 0], [0.24, 0.34], [0.17, 0.5], [0, 0.58]], 12), 0, 0.09, 0, 1, 1, 1, farbe, { snow: 0, glow });
}
