/** Was die Wege begleitet: Laternen mit Löscheimer und Löschkes Schilder. Fuß im Ursprung, Schauseite +z. */
import type { Model } from '../../model.ts';
import { C, DRY, WARE, lathe, matchstick } from '../kit.ts';

const still = { parts: [], pose: () => ({}), windows: [], smokes: [] } as const;

/** Ein Streichholz mit Mütze trägt ein Einmachglas. Darunter hängt ein Eimer, für alle Fälle. */
export const laterne: Model = {
  ...still, name: 'Laterne mit Eimer', area: { x0: -0.2, x1: 0.2, z0: -0.2, z1: 0.2, top: 3.2 },
  base: (g) => {
    matchstick(g, [0, -0.3, 0], [0, 2.75, 0], 0.24, { snow: 0.1 });
    g.add(lathe([[0.27, 0.02], [0.3, 0.14], [0.25, 0.32], [0, 0.5]], 9), 0, 2.72, 0, 1, 1, 1, WARE.papier, { snow: 0.3 });
    g.beam([-0.62, 2.2, 0], [0.78, 2.2, 0], 0.05, C.brett, { snow: 0.3 });
    g.cyl(0.17, 0.17, 0.4, 0.68, 1.68, 0, 0xffd9a0, { snow: 0, glow: 1.5 }, 9);
    g.cyl(0.19, 0.19, 0.08, 0.68, 2.07, 0, C.eisen, { snow: 0.5 }, 9);
    g.cyl(0.2, 0.14, 0.32, -0.52, 1.5, 0, WARE.band, { snow: 0 }, 10);
  },
  detail: (g) => {
    g.beam([-0.52, 2.2, 0], [-0.7, 1.82, 0], 0.014, C.eisen, DRY).beam([-0.52, 2.2, 0], [-0.34, 1.82, 0], 0.014, C.eisen, DRY);
    g.add(lathe([[0.29, 0.02], [0.33, 0.08], [0.29, 0.15]], 10), 0, 2.72, 0, 1, 1, 1, WARE.mehl, DRY).ball(0.09, 0, 3.24, 0, WARE.mehl, DRY, 7);
  },
  lamps: [{ x: 0.68, y: 1.9, z: 0, r: 7, color: C.warm, power: 0.7 }], signs: [],
};
/** Dieselbe Laterne, wo world/table/places.ts den Lichtfleck schon gelegt hat */
export const straßenlaterne: Model = { ...laterne, lamps: [] };

/** Tafel an zwei Hölzern; der Reisende liest sie im Vorbeigehen der Reihe nach. */
export const tafel = (text: string): Model => ({
  ...still, name: text, area: { x0: -1.8, x1: 1.8, z0: -0.15, z1: 0.15, top: 2.2 },
  base: (g) => {
    for (const s of [-1, 1]) matchstick(g, [s * 1.45, -0.3, -0.09], [s * 1.45, 2, -0.09], 0.16, { snow: 0.1 });
    g.box(3.5, 0.78, 0.08, 0, 1.02, 0, C.papier, { snow: 0.3 });
    g.box(3.6, 0.09, 0.14, 0, 1.8, 0, WARE.band, { snow: 0.6 });
  },
  detail: () => {}, lamps: [],
  signs: [{ text, w: 3.3, h: 0.62, o: { bg: '#f5ecd8', fg: '#8f1d18', px: 110 }, at: [0, 1.41, 0.05], ry: 0 }],
});
