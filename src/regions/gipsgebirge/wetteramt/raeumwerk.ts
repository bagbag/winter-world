import type { Model } from '../../model.ts';
import { C, DRY, lathe, line, polar } from './kit.ts';
import type { WetteramtState } from './zustand.ts';

/** Kurbel mit zwei Kochlöffeln, die an den Reifen klopfen: So wird das Sieb schneefrei, ohne dass jemand schaufelt. */
const ACHSE = 0.95, LAGER = 0.78;
export const raeumwerk: Model<WetteramtState> = {
  name: 'Räumwerk',
  area: { x0: -1.1, x1: 1.6, z0: -0.9, z1: 1.9, top: 2 },
  base: (g) => {
    for (const x of [-0.72, 0.72]) {
      for (const z of [-0.5, 0.75]) g.beam([x, 0, z], [x, ACHSE + 0.08, 0.05], 0.07, C.brettDunkel, DRY);
      g.beam([x, 0.3, -0.42], [x, 0.3, 0.6], 0.05, C.brettDunkel, DRY);
    }
  },
  detail: (g) => {
    for (const x of [-0.72, 0.72]) g.cyl(0.13, 0.13, 0.18, x, ACHSE - 0.04, 0.05, C.messing, { rz: Math.PI / 2, snow: 0 }, 10);
    g.beam([-0.72, LAGER, 0.42], [0.72, LAGER, 0.42], 0.045, C.eisen, DRY);
    // Ölkännchen
    g.at(-0.98, 0.02, -0.4, 0.5, () => { lathe(g, [[0, 0], [0.13, 0], [0.13, 0.16], [0.03, 0.24]], 10, C.rot, DRY); g.beam([0, 0.2, 0], [0.2, 0.38, 0], 0.014, C.zinn, DRY); });
  },
  parts: [
    {
      name: 'kurbel', at: [0, ACHSE, 0.05],
      draw: (g) => {
        g.beam([-0.8, 0, 0], [1.03, 0, 0], 0.05, C.eisen, DRY);
        for (const x of [-0.28, 0.28]) { g.cyl(0.13, 0.13, 0.1, x, -0.05, 0, C.petrol, { rz: Math.PI / 2, snow: 0 }, 10); g.beam([x, 0, 0], [x, -0.25, 0], 0.05, C.petrol, DRY); }
        g.torus(0.5, 0.05, 1.02, 0, 0, C.rot, { ry: Math.PI / 2, snow: 0 });
        for (let i = 0; i < 4; i++) { const p = polar(i * 90, 0.5, 0); g.beam([1.02, 0, 0], [1.02, p[0], p[2]], 0.035, C.rot, DRY); }
        g.beam([1.02, 0.5, 0], [1.42, 0.5, 0], 0.03, C.eisen, DRY);
        g.cyl(0.075, 0.06, 0.26, 1.3, 0.37, 0, C.span, { rz: Math.PI / 2, snow: 0 }, 9);
      },
    },
    {
      name: 'klopfer', at: [0, LAGER, 0.42],
      draw: (g) => {
        for (const x of [-0.28, 0.28]) {
          line(g, [[x, 0, -0.55], [x, 0, 0.95]], 0.05, C.span, DRY);
          g.ball(0.2, x, 0, 1.12, C.span, { snow: 0.1, sy: 0.35, sz: 1.35 }, 10);
          g.ball(0.13, x, 0.035, 1.12, C.reifen, { snow: 0, sy: 0.35, sz: 1.35 }, 8);
        }
      },
    },
  ],
  // Einmal je Umdrehung hebt der Nocken die Löffel, dann fallen sie.
  pose: (s) => { const u = (s.kurbel / (Math.PI * 2)) % 1; return { kurbel: { rx: s.kurbel }, klopfer: { rx: 0.3 - (u < 0.8 ? (u / 0.8) ** 1.5 : (1 - u) / 0.2) * 0.55 } }; },
  lamps: [], windows: [], signs: [], smokes: [],
};
