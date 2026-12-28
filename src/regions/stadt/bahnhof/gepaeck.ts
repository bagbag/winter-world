import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, LEDER, dry, suitcase, type Draw } from './kit.ts';

/** Gepäck: Kofferwagen, Stapel und das offene Gepäckdach westlich der Halle. */
const still = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] };

function wheel(g: Geo, x: number, z: number, r = 0.17): void {
  g.torus(r, 0.028, x, r, z, 0xb23a34);
  g.cyl(0.035, 0.035, 0.07, x, r - 0.035, z, C.messing, { rx: Math.PI / 2 }, 8);
  for (let i = 0; i < 3; i++) g.box(0.022, r * 1.9, 0.02, x, r * 0.05, z, 0xb23a34, { rz: (i * Math.PI) / 3 });
}
/** Hutschachtel mit Band */
const hatbox = (g: Geo, x: number, y: number, z: number, r: number, c: number) => {
  g.cyl(r, r, r * 1.1, x, y, z, c, {}, 16);
  g.cyl(r * 1.05, r * 1.05, r * 0.25, x, y + r * 0.9, z, C.papier, {}, 16);
  g.torus(r * 0.3, r * 0.08, x, y + r * 1.25, z, 0xc8302a);
};

/** Fahrtrichtung +x, Deichsel vorn. Wird später als Fahrzeug bewegt; Räder drehen über `rad/…`. */
export type TrolleyState = { /** Drehwinkel der Räder, rad */ readonly roll?: number; /** Deichsel, 0 liegt an … 1 gezogen */ readonly pull?: number };
export const trolley: Model<TrolleyState> = {
  ...still,
  name: 'Kofferwagen',
  area: { x0: -0.95, x1: 1.65, z0: -0.46, z1: 0.46, top: 1.75 },
  base: dry((g) => {
    g.box(1.5, 0.07, 0.72, 0, 0.36, 0, C.holzHell);
    for (const s of [-1, 1]) g.box(1.54, 0.09, 0.05, 0, 0.32, s * 0.36, 0x2f5a4c);
    g.box(0.05, 0.62, 0.7, -0.74, 0.4, 0, 0x2f5a4c);
    suitcase(g, 0.62, 0.44, 0.24, -0.36, 0.43, -0.16, 0, 0.04);
    suitcase(g, 0.56, 0.38, 0.22, 0.32, 0.43, -0.17, 1, -0.05);
    suitcase(g, 0.7, 0.2, 0.46, -0.12, 0.88, -0.12, 2, 0.06);
  }),
  detail: dry((g) => {
    for (let i = 0; i < 5; i++) g.box(1.5, 0.004, 0.012, 0, 0.43, -0.28 + i * 0.14, C.holzDunkel);
    for (const x of [-0.5, 0.5]) g.box(0.06, 0.06, 0.66, x, 0.24, 0, C.eisenDunkel);
    suitcase(g, 0.44, 0.32, 0.17, -0.42, 0.43, 0.14, 4, 0.08);
    suitcase(g, 0.36, 0.26, 0.15, 0.05, 0.43, 0.16, 6, -0.12);
    hatbox(g, 0.5, 0.43, 0.14, 0.16, 0xef9fb0);
    hatbox(g, 0.02, 1.09, -0.1, 0.13, 0x3f78b8);
    // Skier, mit Schal zusammengebunden; ein Käfig ohne Vogel, dafür mit Apfel
    for (const q of [0, 1]) g.box(0.055, 1.25, 0.02, -0.66 + q * 0.03, 0.43, 0.2 + q * 0.07, [0xf0b93a, 0xc8302a][q]!, { rz: 0.04 });
    g.box(0.14, 0.06, 0.18, -0.65, 1.05, 0.235, 0x3f9a62);
    g.box(0.05, 0.22, 0.03, -0.62, 0.86, 0.31, 0x3f9a62);
    g.box(0.24, 0.03, 0.24, -0.3, 1.09, -0.12, C.messing);
    for (let i = 0; i < 8; i++) g.beam([-0.41 + (i % 4) * 0.073, 1.1, i < 4 ? -0.23 : -0.01], [-0.41 + (i % 4) * 0.073, 1.32, i < 4 ? -0.23 : -0.01], 0.006, C.messing);
    g.box(0.25, 0.02, 0.25, -0.3, 1.32, -0.12, C.messing);
    g.torus(0.04, 0.008, -0.3, 1.38, -0.12, C.messing);
    g.ball(0.05, -0.3, 1.16, -0.12, 0xc8302a, {}, 8);
    // Teddy sitzt obenauf und passt auf
    g.at(0.3, 0.86, -0.16, 0.3, () => {
      const f = 0xb07a45;
      g.ball(0.09, 0, 0.09, 0, f, { sy: 1.1 }, 9);
      g.ball(0.07, 0, 0.24, 0.01, f, {}, 9);
      for (const s of [-1, 1]) {
        g.ball(0.026, s * 0.05, 0.3, 0, f, {}, 6);
        g.ball(0.035, s * 0.075, 0.03, 0.08, f, { sz: 1.5 }, 6);
        g.ball(0.028, s * 0.1, 0.13, 0.03, f, { sy: 1.6 }, 6);
        g.ball(0.009, s * 0.026, 0.255, 0.074, C.dunkel, {}, 5);
      }
      g.ball(0.03, 0, 0.225, 0.065, 0xe0b98a, {}, 6);
      g.torus(0.055, 0.018, 0, 0.175, 0.01, 0xc8302a, { rx: Math.PI / 2 });
    });
  }),
  parts: [
    ...([[-0.5, 0.42], [0.5, 0.42], [-0.5, -0.42], [0.5, -0.42]] as const).map(([x, z], i) => ({ name: `rad/${i}`, at: [x, 0.17, z] as const, draw: dry((g: Geo) => g.at(0, -0.17, 0, 0, () => wheel(g, 0, 0))) })),
    {
      name: 'deichsel', at: [0.76, 0.33, 0],
      draw: dry((g) => {
        g.beam([0, 0, 0], [0, 0.82, 0], 0.02, C.eisenDunkel);
        g.beam([0, 0.82, -0.13], [0, 0.82, 0.13], 0.024, C.holzHell);
      }),
    },
  ],
  pose: ({ roll = 0, pull = 0 }) => ({ ...Object.fromEntries([0, 1, 2, 3].map((i) => [`rad/${i}`, { rz: -roll }])), deichsel: { rz: -0.12 - pull * 0.85 } }),
};

/** Wartendes Gepäck. Drei Fassungen, die sich nicht gleichen. */
const PILES: readonly Draw[] = [
  (g) => {
    suitcase(g, 0.6, 0.44, 0.24, -0.1, 0, -0.06, 3, 0.05);
    suitcase(g, 0.42, 0.32, 0.18, 0.44, 0, 0.0, 1, -0.3);
    suitcase(g, 0.44, 0.17, 0.3, -0.1, 0.5, -0.06, 4, 0.2);
    hatbox(g, -0.08, 0.68, -0.06, 0.13, 0xf0b93a);
    suitcase(g, 0.3, 0.22, 0.13, 0.06, 0, 0.2, 5, 0.25);
  },
  (g) => {
    // Seesack, Rucksack mit Becher, Schlitten
    g.cyl(0.13, 0.16, 0.56, -0.3, 0, -0.02, 0x4f6a5a, {}, 12);
    g.torus(0.1, 0.022, -0.3, 0.57, -0.02, C.papier, { rx: Math.PI / 2 });
    g.ball(0.19, 0.05, 0.22, 0, LEDER[2]!, { sy: 1.25, sz: 0.75 }, 10);
    g.box(0.24, 0.1, 0.18, 0.05, 0.38, 0.03, 0x8a2f2a);
    g.cyl(0.04, 0.035, 0.08, 0.2, 0.12, 0.12, C.stahl, {}, 8);
    for (const s of [-1, 1]) {
      g.beam([0.3 + s * 0.1, 0.02, 0.1], [0.34 + s * 0.1, 0.78, -0.12], 0.018, C.holzHell);
      g.beam([0.34 + s * 0.1, 0.78, -0.12], [0.35 + s * 0.1, 0.88, -0.02], 0.018, C.holzHell);
    }
    for (let i = 0; i < 5; i++) g.box(0.24, 0.06, 0.014, 0.31 + i * 0.006, 0.14 + i * 0.13, 0.08 - i * 0.036, 0xc8302a, { rx: -0.28 });
  },
  (g) => {
    // Kiste mit Glasware aus dem Glutwinkel, sehr oft beschriftet: oben, Glas, wirklich
    g.box(0.72, 0.5, 0.5, 0, 0, 0, C.holzHell);
    for (const y of [0.02, 0.2, 0.4]) g.box(0.75, 0.07, 0.53, 0, y, 0, 0xc99a5c);
    for (const s of [-1, 1]) g.box(0.05, 0.515, 0.54, s * 0.3, 0, 0, C.holz);
    for (const s of [-1, 1]) {
      g.box(0.03, 0.13, 0.012, s * 0.13, 0.17, 0.272, C.dunkel);
      g.cone(0.045, 0.07, s * 0.13, 0.3, 0.272, C.dunkel, { sz: 0.15 }, 4);
    }
    for (let i = 0; i < 12; i++) g.beam([-0.3 + i * 0.055, 0.5, ((i * 7) % 5) * 0.08 - 0.16], [-0.32 + i * 0.058, 0.58 + (i % 3) * 0.03, ((i * 3) % 5) * 0.08 - 0.16], 0.008, 0xe2c46a);
    for (const [x, c] of [[-0.18, 0xc8302a], [0.02, 0x3f9a62], [0.2, 0xd9a441]] as const) {
      g.ball(0.1, x, 0.56, 0.02, c, { glow: 0.15 }, 10);
      g.cyl(0.025, 0.025, 0.04, x, 0.645, 0.02, C.messing, {}, 7);
    }
  },
];
export const piles: readonly Model[] = PILES.map((fn, i) => ({ ...still, name: `Gepäckstapel ${i + 1}`, area: { x0: -0.6, x1: 0.7, z0: -0.3, z1: 0.35, top: 1 }, base: dry(fn), detail: () => {} }));

/** Offenes Gepäckdach, Ursprung (−24 | 41,9), Front nach +z. Auf den Regalen: was heute noch mitwill. */
const W = 4.3, D = 2.7, H = 2.35;
export const luggageRoof: Model = {
  ...still,
  name: 'Gepäckdach',
  area: { x0: -2.6, x1: 2.6, z0: -1.8, z1: 1.7, top: 3.5 },
  base: (g) => {
    g.box(W + 0.3, 0.16, D + 0.2, 0, -0.04, 0, C.sockel, { snow: 0.3 });
    for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, D / 2]) {
      if (x === 0 && z > 0) continue;
      g.box(0.13, H, 0.13, x, 0.1, z, C.eisen, { snow: 0 });
    }
    g.box(W + 0.1, H - 0.1, 0.07, 0, 0.12, -D / 2, 0x7a4e30, { snow: 0, glow: 0.05 });
    for (const x of [-W / 2, W / 2]) g.box(0.07, 1.05, D - 0.1, x, 0.12, 0, 0x7a4e30, { snow: 0 });
    g.box(W + 0.2, 0.14, 0.12, 0, H, D / 2, C.eisen, { snow: 0 });
    // Pultdach nach hinten
    const t = 0.24;
    g.box(W + 0.7, 0.09, D + 0.7, 0, H + 0.38, 0, C.schiefer, { rx: -t, snow: 0 });
    g.box(W + 0.6, 0.15, D + 0.6, 0, H + 0.49, -0.03, C.schnee, { rx: -t });
    for (const z of [-0.85, -0.1]) for (const y of z < -0.5 ? [0.12, 0.68, 1.22] : []) g.box(W - 0.2, 0.05, 0.62, 0, y + 0.02, z - 0.1, C.holzHell, { snow: 0, glow: 0.05 });
  },
  detail: (g) => {
    for (let i = 0; i < 9; i++) g.cone(0.026, -0.12 - ((i * 5) % 4) * 0.05, -2.3 + i * 0.58, 2.42, -D / 2 - 0.36, 0xc4e2f0, { snow: 0 }, 5);
    dry((f) => {
      for (let i = 0; i < 13; i++) f.box(0.015, H - 0.2, 0.02, -2.05 + i * 0.342, 0.14, -D / 2 + 0.04, C.holzDunkel);
      for (const x of [-2.02, -0.68, 0.68, 2.02]) f.box(0.07, 1.75, 0.6, x, 0.12, -0.95, C.holz);
      // Regalreihen: jede Lücke ist abgeholt worden
      let n = 3;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
        n = (n * 7 + 5) % 31;
        if (n % 6 === 0) continue;
        const x = -1.76 + c * 0.44 + (c > 2 ? 0.02 : 0), y = [0.19, 0.75, 1.29][r]!;
        if (Math.abs(Math.abs(x) - 0.68) < 0.16) continue;
        if (n % 5 === 0) hatbox(f, x, y, -0.88, 0.14, LEDER[n % 8]!);
        else suitcase(f, 0.34 + (n % 3) * 0.03, 0.27 + (n % 4) * 0.035, 0.17 + (n % 2) * 0.05, x, y, -0.84, n, ((n % 5) - 2) * 0.05, false, true);
      }
      // Tresen mit Aufklebern, Kleistertopf und Bürste
      f.box(1.5, 0.72, 0.42, -1.2, 0.12, 0.98, 0x2f5a4c);
      f.box(1.62, 0.06, 0.52, -1.2, 0.84, 0.98, C.holzHell);
      for (let i = 0; i < 4; i++) f.box(0.32, 0.5, 0.03, -1.74 + i * 0.36, 0.22, 1.2, 0x3b7c68);
      for (let i = 0; i < 5; i++) f.box(0.13, 0.012, 0.1, -1.76 + i * 0.17, 0.9, 0.94, [0xf0b93a, 0x3f78b8, 0xf4efe4, 0xef9fb0, 0x3f9a62][i]!, { ry: (i % 3) * 0.2 - 0.2 });
      f.cyl(0.07, 0.06, 0.12, -0.72, 0.9, 0.96, C.stahl, {}, 10);
      f.beam([-0.72, 0.95, 0.96], [-0.64, 1.14, 0.92], 0.012, C.holzHell);
      // Sackkarre
      for (const s of [-1, 1]) {
        f.beam([0.95 + s * 0.15, 0.24, 0.9], [0.95 + s * 0.15, 1.18, 0.52], 0.02, C.eisenDunkel);
        f.torus(0.1, 0.028, 0.95 + s * 0.2, 0.23, 0.86, C.dunkel, { ry: Math.PI / 2 });
      }
      for (const q of [0.35, 0.65, 0.95]) f.box(0.3, 0.03, 0.03, 0.95, 0.12 + q, 0.9 - q * 0.38 + 0.03, C.eisenDunkel);
      f.box(0.36, 0.025, 0.24, 0.95, 0.15, 1.02, C.eisenDunkel);
      suitcase(f, 0.44, 0.36, 0.18, 0.95, 0.175, 1.03, 7, 0.06);
      // Ein Koffer hat Beine bekommen: vier Paar Stiefel zum Mitnehmen
      for (let i = 0; i < 3; i++) {
        const x = 1.55 + (i % 2) * 0.24;
        f.cyl(0.05, 0.055, 0.2, x, 0.12, 0.7 + i * 0.2, LEDER[(i * 3) % 8]!, {}, 8);
        f.ball(0.055, x, 0.15, 0.76 + i * 0.2, LEDER[(i * 3) % 8]!, { sz: 1.4, sy: 0.7 }, 6);
      }
      f.beam([-0.4, H + 0.05, 0.3], [-0.4, 2.2, 0.3], 0.014, C.messing);
      f.cone(0.2, 0.12, -0.4, 2.12, 0.3, 0x2f5a4c, {}, 12);
      f.ball(0.075, -0.4, 2.1, 0.3, C.birne, { glow: 4 }, 7);
      // Bildschild: ein Koffer
      f.box(0.8, 0.5, 0.05, 1.1, H - 0.1, D / 2 + 0.1, 0x1c3f66);
      f.box(0.42, 0.24, 0.02, 1.1, H + 0.0, D / 2 + 0.13, C.papier);
      f.torus(0.07, 0.018, 1.1, H + 0.26, D / 2 + 0.13, C.papier);
      for (const s of [-1, 1]) f.box(0.03, 0.23, 0.022, 1.1 + s * 0.12, H + 0.005, D / 2 + 0.132, 0x1c3f66);
    })(g);
  },
  lamps: [{ x: -0.4, y: 2.1, z: 0.6, r: 4.4, color: C.warm, power: 0.75 }],
};
