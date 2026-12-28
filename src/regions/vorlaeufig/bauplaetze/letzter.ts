import { WARE, type Model } from '../../model.ts';
import { C, DRY, hoop, board, measure, pencil, ring, write } from './kit.ts';

/**
 * Der letzte Bauplatz, Nummer neun, am Ende der Allee. Er gehört nicht zu den acht aus G6 und wird nie bebaut.
 * Ein Grundriss, darin nur ein Stuhl. Er hat eine Größe, die hier niemandem passt.
 */
export type LetzterState = { /** alle fünfzehn Schilder gefunden */ readonly gefunden: boolean };
const SX = 0.5, SZ = -0.4, SR = 0.35;
export const letzterPlatz: Model<LetzterState> = {
  name: 'Letzter Bauplatz', area: { x0: -6.2, x1: 6.2, z0: -6, z1: 6.4, top: 4.2 },
  base: (g) => {
    // Grundriss einer Stube: Wände doppelt, Tür zur Allee offen, Fenster zum Zimmer
    const w = { w: 0.17, seed: 201, double: 0 };
    for (const k of [0, 0.42]) {
      pencil(g, [[-4.6 + k, 1.1], [-4.6 + k, 4.4 - k], [4.6 - k, 4.4 - k], [4.6 - k, -4.4 + k], [-4.6 + k, -4.4 + k], [-4.6 + k, -1.1]], { ...w, seed: 201 + k * 10 });
    }
    for (const s of [-1, 1]) pencil(g, [[-4.6, s * 1.1], [-4.18, s * 1.1]], { w: 0.12, seed: 210 });
    // Der Stuhl
    g.at(SX, 0, SZ, SR, () => {
      for (const x of [-1, 1]) {
        g.box(0.17, 1.3, 0.17, x * 0.68, 0, 0.66, C.holzDunkel, { snow: 0 });
        g.box(0.17, 3.2, 0.17, x * 0.68, 0, -0.68, C.holzDunkel, { snow: 0.6 });
      }
      g.box(1.62, 0.14, 1.6, 0, 1.3, 0, 0x9a6638, { snow: 0.1 });
    });
  },
  detail: (g) => {
    measure(g, [-4.6, 5.1], [4.6, 5.1], 0.07);
    ring(g, -4.4, 1.1, 2.1, { from: -Math.PI / 2, to: 0, n: 10, w: 0.08 });
    for (const x of [-1.4, 1.4]) pencil(g, [[x, 4.45], [x, 3.95]], { w: 0.09, seed: 220 });
    pencil(g, [[-1.4, 4.2], [1.4, 4.2]], { w: 0.08, seed: 221 });
    g.at(SX, 0, SZ, SR, () => {
      // Lehne, Sprossen, Zapfen, ein Kissen aus echtem Stoff
      for (const y of [1.95, 2.42, 2.88]) g.box(1.24, y > 2.8 ? 0.3 : 0.17, 0.09, 0, y, -0.68, 0x9a6638, { snow: 0.4 });
      for (const x of [-1, 1]) {
        g.box(0.09, 0.1, 1.2, x * 0.68, 0.5, 0, C.holzDunkel, DRY);
        g.ball(0.12, x * 0.68, 3.26, -0.68, C.holzDunkel, { snow: 0.6 }, 9);
        for (const z of [-0.68, 0.66]) g.box(0.22, 0.05, 0.22, x * 0.68, 0, z, C.graphit, DRY);
      }
      for (const z of [-0.66, 0.66]) g.box(1.2, 0.1, 0.09, 0, 0.72, z, C.holzDunkel, DRY);
      for (let i = 0; i < 4; i++) g.box(0.02, 0.006, 1.58, -0.6 + i * 0.4, 1.442, 0, C.holzDunkel, DRY);
      g.box(1.2, 0.17, 1.15, 0, 1.44, 0.08, WARE.papier, DRY);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.ball(0.1, x * 0.6, 1.53, 0.08 + z * 0.57, WARE.papier, DRY, 7);
      g.ball(0.07, 0, 1.6, 0.08, WARE.mehl, DRY, 7);
      // Fundstelle 15: Garn und Papierschild. Das Wort zeigt später die Oberfläche.
      const p = [[0.68, 1.3, 0.76], [0.78, 1.05, 0.8], [0.7, 0.8, 0.84], [0.8, 0.62, 0.8]] as const;
      for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.02, C.faden, DRY);
      hoop(g, 0.13, 0.025, 0.68, 1.24, 0.66, C.faden, { snow: 0, rx: Math.PI / 2 });
      g.box(0.32, 0.4, 0.015, 0.8, 0.22, 0.8, C.papier, { snow: 0, rz: 0.12 });
      g.box(0.2, 0.035, 0.02, 0.82, 0.4, 0.803, C.graphit, { snow: 0, rz: 0.12 });
      // Der Faden läuft weiter und verlässt den Grundriss.
      g.beam([0.8, 0.62, 0.8], [1.5, 0.03, 1.5], 0.018, C.faden, DRY);
    });
    pencil(g, [[2.42, 0.42], [3.4, 1.5], [3.1, 2.7], [4.1, 3.6], [5.9, 3.9]], { w: 0.05, seed: 230, color: C.faden, over: 0, sheet: { lying: true, level: 0.042 } });
    // Spuren im Staub: Hier hat schon jemand Probe gestanden, nicht gesessen.
    for (let i = 0; i < 7; i++) g.box(0.12, 0.008, 0.24, -3.4 + i * 0.42, 0.02, 0.7 - i * 0.08 + (i % 2) * 0.22, 0xb59a70, { snow: 0, ry: 1.4 });
    write(g, '9', -5.4, -3.4, 0.9, { w: 0.12 });
  },
  parts: [
    {
      name: 'laterne', at: [-1.35, 0, 0.75],
      draw: (g) => {
        g.box(0.62, 0.1, 0.62, 0, 0, 0, C.eisen, DRY);
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.06, 0.75, 0.06, x * 0.25, 0.1, z * 0.25, C.eisen, DRY);
        g.box(0.42, 0.62, 0.42, 0, 0.14, 0, 0xffdf9c, { snow: 0, glow: -1.1 });
        g.ball(0.1, 0, 0.42, 0, 0xffb84a, { snow: 0, glow: -3, sy: 1.6 }, 8);
        g.cone(0.48, 0.32, 0, 0.84, 0, C.eisen, { snow: 0, ry: Math.PI / 4 }, 4);
        hoop(g, 0.15, 0.03, 0, 1.26, 0, C.messing, DRY);
      },
    },
    {
      name: 'schild', at: [-3.1, 0, 2.9],
      schrift: (g) => g.at(0, 0, 0, -0.25, () => {
        write(g, 'BESETZT', 0, 1.9, 0.24, { sheet: board(0.13), w: 0.04 });
        write(g, 'KOMMT GLEICH', 0, 1.56, 0.2, { sheet: board(0.13), w: 0.032 });
      }),
      draw: (g) => g.at(0, 0, 0, -0.25, () => {
        g.box(0.12, 1.5, 0.12, 0, 0, 0, C.holz, DRY);
        g.box(2.3, 0.86, 0.09, 0, 1.4, 0.08, C.papier, DRY);
        for (const s of [-1, 1]) g.cyl(0.05, 0.05, 0.04, s * 1.03, 2.1, 0.13, WARE.band, { snow: 0, rx: Math.PI / 2 }, 8);
      }),
    },
  ],
  pose: ({ gefunden }) => ({ laterne: { show: gefunden }, schild: { show: gefunden } }),
  lamps: [{ x: -1.35, y: 0.5, z: 0.75, r: 7, color: C.warm, power: 1.1 }], windows: [], signs: [], smokes: [],
};
