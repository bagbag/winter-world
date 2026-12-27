import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, FLOOR, dry, lathe, pane, patch, type GlassModel } from './kit.ts';

/** Achteckiger Kiosk am Durchgang. Ursprung (−0,9 | 41,85), Verkauf nach +z zum Bahnsteig und nach −x zum Fußweg. */
const R = 1.18, F = FLOOR, H = 2.35, GREEN = 0x2f6a58, RED = 0x9c2f2c;
const side = (i: number) => ((i + 0.5) / 8) * TAU;
/** Mitte und Drehung einer Seite; 0 liegt bei +z. Offen sind vorn drei und links eine. */
const face = (i: number) => {
  const a = (i / 8) * TAU, d = R * Math.cos(Math.PI / 8);
  return { x: Math.sin(a) * d, z: Math.cos(a) * d, ry: a };
};
const OPEN = [7, 0, 1, 6], W = 2 * R * Math.sin(Math.PI / 8);

export type KioskState = { /** Bündel des Tischrand-Boten vor der Tür, 0 bis 4. Kommen morgens mit dem Zug. */ readonly bundles?: number; /** Drehung des Kartenständers, rad */ readonly rack?: number };

/** Gefaltete Zeitung */
const paper = (g: Geo, x: number, y: number, z: number, ry: number, rx = 0) => {
  g.box(0.2, 0.018, 0.27, x, y, z, C.papier, { ry, rx, glow: 0.05 });
  g.at(x, y, z, ry, () => {
    if (rx) return;
    patch(g, 0.16, 0.035, 0, 0.026, -0.09, 0x3a3634);
    patch(g, 0.07, 0.08, -0.04, 0.026, -0.01, 0x8fa3b0);
    for (let i = 0; i < 3; i++) patch(g, 0.07, 0.012, 0.045, 0.026, -0.035 + i * 0.03, 0x8a8178);
  });
};
export const bundle = (g: Geo): void => {
  for (let i = 0; i < 7; i++) g.box(0.34, 0.032, 0.26, (i % 2) * 0.008, i * 0.033, (i % 3) * 0.006, i % 2 ? 0xf5ecd8 : 0xe6dcc6);
  g.box(0.022, 0.24, 0.28, 0, -0.002, 0.004, 0x3f78b8);
  g.box(0.36, 0.24, 0.022, 0.004, -0.002, 0.004, 0x3f78b8);
};

export const kiosk: GlassModel<KioskState> = {
  name: 'Zeitungskiosk',
  area: { x0: -1.75, x1: 1.75, z0: -1.55, z1: 1.75, top: 4.5 },
  base: (g) => {
    g.cyl(R + 0.14, R + 0.2, F, 0, 0, 0, C.sockel, { ry: Math.PI / 8, snow: 0.4 }, 8);
    g.cyl(R - 0.02, R - 0.02, 0.03, 0, F - 0.01, 0, 0x8a5a38, { ry: Math.PI / 8, snow: 0 }, 8);
    dry((f) => {
      for (let i = 0; i < 8; i++) {
        const { x, z, ry } = face(i), a = side(i), open = OPEN.includes(i);
        f.box(W, open ? 0.72 : H - F, 0.09, x, F, z, GREEN, { ry, glow: 0.04 });
        f.box(W - 0.02, open ? 0.7 : H - F - 0.02, 0.03, x * 0.94, F, z * 0.94, 0xe6c68f, { ry, glow: -0.22 });
        f.cyl(0.055, 0.055, H - F, Math.sin(a) * R, F, Math.cos(a) * R, C.rahmen, {}, 7);
        f.box(W + 0.04, 0.24, 0.13, x * 1.01, H - 0.24, z * 1.01, i % 2 ? GREEN : 0x3b7c68, { ry });
        if (open) f.box(W + 0.06, 0.05, 0.36, x * 1.06, F + 0.72, z * 1.06, C.holzHell, { ry, glow: 0.05 });
      }
    })(g);
    // Zwiebelhaube mit Schneemütze
    lathe(g, [[R + 0.42, 0], [R + 0.36, 0.1], [R - 0.05, 0.34], [0.62, 0.62], [0.42, 0.86], [0.2, 1.2], [0.05, 1.5], [0, 1.52]], 0, H - 0.02, 0, RED, 8, { ry: Math.PI / 8, snow: 0.35 });
    lathe(g, [[R + 0.3, 0.17], [R + 0.2, 0.3], [R - 0.08, 0.43], [0.6, 0.7], [0.4, 0.92], [0, 1.02]], 0, H, 0, C.schnee, 8, { ry: Math.PI / 8 });
    g.cyl(R + 0.42, R + 0.42, 0.05, 0, H - 0.07, 0, C.holzDunkel, { ry: Math.PI / 8, snow: 0 }, 8);
    // Gerollte Zeitung als Turmspitze
    g.cyl(0.075, 0.075, 0.5, 0, H + 1.55, 0, C.papier, { rz: 0.9, snow: 0.3, glow: 0.15 }, 10);
    g.cyl(0.085, 0.085, 0.07, 0, H + 1.765, 0, 0x3f78b8, { rz: 0.9, snow: 0 }, 10);
  },
  detail: (g) => dry((f) => {
    // Füllungen, Blenden, Zacken
    for (let i = 0; i < 8; i++) {
      const { x, z, ry } = face(i), open = OPEN.includes(i);
      f.at(x, 0, z, ry, () => {
        for (const q of [-0.2, 0.2]) f.box(0.32, 0.46, 0.03, q, F + 0.12, 0.05, 0x3b7c68);
        for (const q of [-0.2, 0.2]) f.box(0.16, 0.16, 0.02, q, F + 0.27, 0.07, 0xd9a441, { rz: Math.PI / 4 });
        if (!open) for (const q of [-0.2, 0.2]) f.box(0.32, 0.8, 0.03, q, F + 0.78, 0.05, 0x3b7c68);
        // Vorn bleibt der Zeitungskopf frei.
        if (i) for (let k = 0; k < 4; k++) f.cone(0.1, -0.15, (k - 1.5) * 0.24, H - 0.05, 0.42, k % 2 ? RED : C.papier, { sz: 0.15 }, 4);
        if (i) f.ball(0.045, 0, H - 0.17, 0.4, C.birne, { glow: 4 }, 7);
      });
    }
    // Verkaufspult: Bote im Fächer, Hefte, Bonbongläser
    f.at(face(0).x, F + 0.77, face(0).z, face(0).ry, () => {
      for (let i = 0; i < 4; i++) paper(f, -0.28 + i * 0.11, 0.005 + i * 0.019, 0.06 + (i % 2) * 0.03, 0.3 - i * 0.18);
      f.cyl(0.07, 0.055, 0.02, 0.3, 0, 0.1, C.messing, {}, 10);
    });
    f.at(face(1).x, F + 0.77, face(1).z, face(1).ry, () => {
      for (let i = 0; i < 3; i++) {
        const x = -0.26 + i * 0.25;
        f.cyl(0.085, 0.085, 0.15, x, 0, 0.04, [0xc8302a, 0xf0b93a, 0x3f9a62][i]!, { glow: 0.3 }, 11);
        for (let k = 0; k < 5; k++) f.ball(0.03, x + Math.cos(k * 1.3) * 0.045, 0.16, 0.04 + Math.sin(k * 1.3) * 0.045, [0xe85a4a, 0xffd76a, 0x6fbf8a][i]!, { glow: 0.3 }, 6);
        f.cyl(0.05, 0.08, 0.05, x, 0.19, 0.04, C.messing, {}, 10);
      }
    });
    f.at(face(7).x, F + 0.77, face(7).z, face(7).ry, () => {
      // Heißer Kakao im Kessel, Becher
      lathe(f, [[0, 0], [0.13, 0], [0.15, 0.1], [0.14, 0.24], [0.06, 0.3], [0, 0.32]], -0.18, 0, 0.0, C.kessel, 12);
      f.beam([-0.18, 0.08, 0.14], [-0.18, 0.06, 0.23], 0.016, C.messing);
      for (let i = 0; i < 5; i++) f.cyl(0.038, 0.032, 0.08, 0.08 + (i % 3) * 0.1, i > 2 ? 0.08 : 0, 0.04 + (i > 2 ? 0.01 : 0), [0xc8302a, 0xf4efe4, 0x3f78b8][i % 3]!, {}, 8);
    });
    f.at(face(6).x, F + 0.77, face(6).z, face(6).ry, () => {
      for (let i = 0; i < 3; i++) f.box(0.2, 0.012, 0.27, -0.25 + i * 0.25, 0.03, 0.05, [0xc8302a, 0xf0b93a, 0x3f78b8][i]!, { rx: 0.25, glow: 0.05 });
      for (let i = 0; i < 3; i++) f.box(0.12, 0.004, 0.1, -0.25 + i * 0.25, 0.048, 0.07, C.papier, { rx: 0.25 });
    });
    // An Klammern aufgehängte Hefte in den vorderen Ecken
    for (const i of [7, 1]) f.at(face(i).x, 0, face(i).z, face(i).ry, () => {
      f.beam([-0.4, 2.02, -0.02], [0.4, 2.02, -0.02], 0.008, C.dunkel);
      for (let k = 0; k < 4; k++) {
        f.box(0.15, 0.21, 0.01, -0.29 + k * 0.193, 1.8, -0.022, [0x3f78b8, 0xf0b93a, 0xef9fb0, 0x3f9a62][(k + i) % 4]!, { glow: 0.12 });
        f.box(0.1, 0.05, 0.012, -0.29 + k * 0.193, 1.93, -0.0195, C.papier, { glow: 0.12 });
        f.box(0.02, 0.05, 0.025, -0.29 + k * 0.193, 1.99, -0.02, C.holzHell);
      }
    });
    // Regal innen an den drei Rückseiten
    for (const i of [3, 4, 5]) f.at(face(i).x * 0.88, F, face(i).z * 0.88, face(i).ry + Math.PI, () => {
      for (let r = 0; r < 4; r++) {
        f.box(0.76, 0.03, 0.18, 0, 0.42 + r * 0.38, 0.03, C.holz);
        for (let k = 0; k < 6; k++) {
          const c = [0xc8302a, 0x3f78b8, 0xf0b93a, 0xf4efe4, 0x3f9a62, 0xef9fb0, 0x6b4a6e][(k * 3 + r * 2 + i) % 7]!;
          if ((r + i) % 2) f.box(0.09, 0.2 + (k % 3) * 0.03, 0.08, -0.29 + k * 0.116, 0.45 + r * 0.38, 0.04, c, { glow: 0.14 });
          else f.cyl(0.04, 0.045, 0.15, -0.29 + k * 0.116, 0.45 + r * 0.38, 0.04, c, { glow: 0.14 }, 8);
        }
      }
    });
    f.ball(0.12, 0, 2.02, 0, C.birne, { glow: 4 }, 9);
    f.beam([0, 2.1, 0], [0, H, 0], 0.012, C.messing);
    f.cyl(0.16, 0.14, 0.05, -0.1, F + 0.32, -0.25, 0xb23a34, {}, 10);
    f.cyl(0.03, 0.1, 0.32, -0.1, F, -0.25, C.eisenDunkel, {}, 7);
    // Zettel an der Rückwand: Abholfach
    f.at(face(4).x, 0, face(4).z, face(4).ry, () => {
      f.box(0.5, 0.4, 0.02, 0, 1.3, 0.075, C.holzDunkel);
      for (let k = 0; k < 6; k++) f.box(0.12, 0.13, 0.008, -0.15 + (k % 3) * 0.15, 1.34 + Math.floor(k / 3) * 0.17, 0.09, [C.papier, 0xbfd4e6, 0xf1d9a8][k % 3]!, { rz: (k % 2) * 0.12 - 0.06 });
    });
  })(g),
  glass: (g) => {
    for (const i of [2]) pane(g, W, 0.01, face(i).x, 1.6, face(i).z, { ry: face(i).ry });
  },
  parts: [
    {
      // Drehständer mit Postkarten aus allen Gegenden, Herr Eilig wird sie brauchen
      name: 'karten', at: [1.28, F, 1.05],
      draw: dry((g) => {
        g.cyl(0.03, 0.17, 0.05, 0, 0, 0, C.eisenDunkel, {}, 10);
        g.cyl(0.02, 0.02, 1.42, 0, 0, 0, C.stahl, {}, 7);
        for (let s = 0; s < 4; s++) g.at(0, 0, 0, (s * TAU) / 4, () => {
          g.box(0.26, 1.0, 0.012, 0, 0.36, 0.1, C.eisenDunkel);
          for (let r = 0; r < 5; r++) {
            const sky = [0x8fc3dd, 0xf2d59a, 0xd9e6ee, 0xf0b48a, 0x9fb4d6][(r + s * 2) % 5]!, land = [0x2f6b9a, 0x7fa364, 0xf4f2ee, 0x7a4a3a, 0x3f7a4d][(r * 2 + s) % 5]!;
            g.box(0.21, 0.15, 0.01, 0, 0.385 + r * 0.19, 0.115, C.papier, { rx: -0.12 });
            g.box(0.18, 0.12, 0.01, 0, 0.4 + r * 0.19, 0.12, sky, { rx: -0.12, glow: 0.1 });
            g.box(0.18, 0.045, 0.012, 0, 0.4 + r * 0.19, 0.126, land, { rx: -0.12, glow: 0.1 });
            g.ball(0.016, -0.05 + ((r + s) % 3) * 0.05, 0.49 + r * 0.19, 0.12, (r + s) % 2 ? 0xffe9a0 : 0xc8302a, { sz: 0.6 }, 6);
          }
        });
        g.ball(0.04, 0, 1.44, 0, C.messing, {}, 7);
      }),
    },
    ...[0, 1, 2, 3].map((i) => ({ name: `bündel/${i}`, at: [-1.33 + (i % 2) * 0.03, 0.02 + (i < 2 ? i * 0.24 : i === 2 ? 0.48 : 0), -0.98 + (i === 3 ? -0.33 : 0)] as const, draw: dry(bundle) })),
  ],
  pose: ({ bundles = 0, rack = 0.4 }) => ({ karten: { ry: rack }, ...Object.fromEntries([0, 1, 2, 3].map((i) => [`bündel/${i}`, { show: i < bundles, ry: i * 0.13 - 0.2 }])) }),
  lamps: [{ x: 0, y: 2, z: 0.6, r: 4.2, color: C.warm, power: 0.85 }],
  windows: [],
  signs: [{ text: 'Tischrand-Bote', w: 0.96, h: 0.2, o: { bg: '#f5ecd8', fg: '#1d1714', font: '"UnifrakturCook", serif', border: '', px: 200 }, at: [0, H - 0.12, face(0).z * 1.01 + 0.072], ry: 0 }],
  smokes: [],
};
