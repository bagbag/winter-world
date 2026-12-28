import { nut, SHELL } from '../boats.ts';
import { moving, nothing, part, HUE, WARM, area, lampAt, line, pin, sheet, signAt, still, turn, windowAt } from '../kit.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { EDGE, PLANK, WAITING } from './masse.ts';

/* Was die Leute am Hafen zum Leben brauchen. Fuß bei y = 0, Schauseite nach +z. */

const K = 0.82, WALL = 1.62;
/** „Zur halben Nuss“: Korken als Wand, darauf die alte Nussschale, kieloben. Tür in der Mitte. */
export const nutHouse = still({
  name: 'Zur halben Nuss', area: area(-2.4, 2.4, -1.45, 1.45, 3.4),
  base: (g) => {
    g.cyl(1, 1, 0.1, 0, 0, 0, HUE.woodDark, { sx: 2, sz: 1.24, snow: 0.3 }, 20);
    // Vorn bleibt die Lücke für die Tür.
    for (let i = 0; i < 15; i++) {
      const a = 0.38 + (i / 14) * (Math.PI * 2 - 0.76);
      g.cyl(0.24, 0.26, WALL, Math.sin(a) * 1.76, 0.06, Math.cos(a) * 1.0, i % 3 ? HUE.cork : 0xb98452, { snow: 0.3 }, 9);
    }
    sheet(g, 'nussdach', 40, 7, (u, v) => { const [x, y, z] = nut(1 - u, v); return [z * K, WALL + (0.84 - y) * K, x * K]; }, SHELL, { snow: 0.6, tint: (u, v) => 0.82 + 0.2 * Math.sin((1 - u) * Math.PI * 22 + Math.sin(v * 11) * 1.4) });
    g.box(0.94, 1.6, 0.3, 0, 0.06, 1.0, HUE.wood, { snow: 0.3 });
    g.box(0.72, 1.4, 0.06, 0, 0.1, 1.17, HUE.glass, { snow: 0 });
    g.ball(0.045, 0.26, 0.8, 1.22, HUE.brass, { snow: 0 }, 6);
    g.box(1, 0.08, 0.36, 0, 0, 1.36, HUE.woodDark, { snow: 0.4 });
    for (const s of [-1, 1]) g.box(0.6, 0.62, 0.12, s * 1.06, 0.68, 0.98, HUE.cream, { ry: s * 0.5, snow: 0.3 });
    // Fingerhut auf einem Halm als Schornstein
    g.cyl(0.09, 0.09, 0.62, 1.05, WALL + 0.75, -0.2, HUE.flour, {}, 8);
    turn(g, [[0.16, 0], [0.12, 0.2], [0, 0.22]], 1.05, WALL + 1.34, -0.2, HUE.brass, { seg: 10 });
    g.ball(0.1, 0.62, 1.52, 1.3, WARM, { glow: 4, snow: 0 }, 7);
  },
  windows: [-1, 1].map((s) => windowAt(s * 1.06 + Math.sin(s * 0.5) * 0.07, 0.99, 0.98 + Math.cos(0.5) * 0.07, s * 0.5, 0.5, 0.52, s > 0 ? KIND.leser : KIND.pflanze)),
  lamps: [lampAt(0.5, 1.5, 2, 4.5, 0.6)],
  smokes: [[1.05, WALL + 1.7, -0.2]],
  signs: [signAt('Zur halben Nuss\nZimmer frei, bis die Fähre geht', 0, WALL + 0.48, 1.5, 0, 2.1, 0.5, { bg: '#f0e3c6', fg: '#23415c', px: 170 })],
});

/** Bank für alle, die auf die Fähre warten: zwei Bauklötze, ein Lineal. Sitz 0,5 hoch. */
export const waitingBench = still({
  name: 'Wartebank', area: area(-1.3, 1.3, -0.35, 0.3, 2.1),
  base: (g) => {
    for (const [s, c] of [[-1, HUE.band], [1, HUE.paper]] as const) g.box(0.36, 0.42, 0.4, s * 0.75, 0, 0, c);
    g.box(2.1, 0.08, 0.5, 0, 0.42, 0, HUE.rule, { snow: 0.4 });
    for (const s of [-1, 1]) g.box(0.07, 0.5, 0.07, s * 0.85, 0.5, -0.25, HUE.woodDark);
    g.box(2.1, 0.22, 0.05, 0, 0.76, -0.25, HUE.rule, { snow: 0.4 });
    pin(g, 1.2, 0, -0.2, 1.85, HUE.band, 0.04);
  },
  signs: [signAt('Fähre: gleich', 1.2, 1.55, -0.15, 0, 0.95, 0.32, { bg: '#23415c', fg: '#ffe08a', px: 200 })],
});
/** Koffer der Wartenden, steht neben der Bank, solange jemand wartet */
export const suitcase = (g: Geo): void => {
  g.box(0.56, 0.4, 0.2, 0, 0, 0, HUE.woodDark, { snow: 0 });
  for (const s of [-1, 1]) g.box(0.05, 0.42, 0.22, s * 0.16, 0, 0, HUE.brass, { snow: 0 });
  g.box(0.18, 0.05, 0.05, 0, 0.42, 0, HUE.ink, { snow: 0 });
};
export const SUITCASE = [WAITING[0] - 1.4, WAITING[1], WAITING[2]] as const;

/** Pausenbrett über zwei Garnrollen, Sitz 0,5 hoch */
export const breakBoard = still({
  name: 'Pausenbrett', area: area(-1.4, 1.4, -0.3, 0.3, 0.5),
  base: (g) => {
    for (const s of [-1, 1]) turn(g, [[0.26, 0], [0.26, 0.07], [0.15, 0.1], [0.15, 0.34], [0.26, 0.37], [0.26, 0.43], [0, 0.43]], s * 0.95, 0, 0, HUE.woodDark, { seg: 12 });
    g.box(2.7, 0.07, 0.44, 0, 0.43, 0, HUE.wood, { snow: 0.4 });
  },
});

/** Sicherungskasten am Schuppen: ein Stecker, eine Dose. Mitte der Rückwand im Ursprung. */
export const fuseBox = still({
  name: 'Sicherungskasten', area: area(-0.25, 0.25, 0, 0.3, 0.6),
  base: (g) => {
    g.box(0.44, 0.56, 0.14, 0, 0, 0.07, HUE.steel, { snow: 0.3 });
    g.box(0.24, 0.24, 0.05, 0, 0.18, 0.16, HUE.flour, { snow: 0 });
    g.box(0.13, 0.15, 0.12, 0, 0.225, 0.22, HUE.ink, { snow: 0 });
    line(g, [[0, 0.25, 0.26], [0.02, 0.02, 0.24], [0.05, -0.5, 0.12], [0.05, -0.92, 0.1]], 0.02, HUE.ink, { snow: 0 });
  },
});

/** Planke zur Nussschale. `aus` 1: liegt auf dem Rand des Boots, 0: hochgeklappt. Bezug ist die Mitte der Kaikante. */
export const planke = moving<{ readonly aus: number }>({
  name: 'Planke', area: area(PLANK.x - EDGE[0] - 0.7, PLANK.x - EDGE[0] + 0.7, -0.6, 1.4, 1.6),
  base: (g) => { for (const s of [-1, 1]) g.box(0.12, 0.2, 0.2, PLANK.x - EDGE[0] + s * 0.42, 0, PLANK.z0 - EDGE[2], HUE.woodDark, { snow: 0.3 }); },
  parts: [part({ name: 'brett', at: [PLANK.x - EDGE[0], 0.1, PLANK.z0 - EDGE[2]], base: (g) => { for (const s of [-1, 1]) g.beam([s * 0.17, 0, 0], [s * 0.17, 0.3, PLANK.z1 - PLANK.z0], 0.16, s > 0 ? HUE.wood : 0xd2a870, { snow: 0.3 }); }, detail: nothing })],
  pose: ({ aus }) => ({ brett: { rx: (aus - 1) * 1.25 } }),
});
