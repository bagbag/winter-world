import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, HOLZ, KAHL, METALL, STOFF, WEISS, punkt, still, times } from './kit.ts';

/** Schneeburg zwischen den beiden Reihen der Werfer. Niedrig, damit die Bälle darüber fliegen. */
export const schneeburg: Model = {
  ...still,
  name: 'Schneeburg',
  area: { x0: -0.72, x1: 0.72, z0: -0.7, z1: 0.62, top: 1.25 },
  base: (g) => {
    // Halbrund nach Norden, Quader aus dem Sandeimer
    times(9, (i) => {
      const a = Math.PI * (1.02 + (i / 8) * 0.96), x = Math.cos(a) * 0.6, z = Math.sin(a) * 0.55;
      g.box(0.25, 0.3, 0.2, x, 0, z, C.schnee, { ...WEISS, ry: Math.PI / 2 - a });
      if (i % 2 === 0) g.box(0.19, 0.13, 0.18, x, 0.3, z, C.schnee, { ...WEISS, ry: Math.PI / 2 - a });
    });
    for (const s of [-1, 1]) g.cyl(0.13, 0.17, 0.42, s * 0.6, 0, 0.06, C.schnee, WEISS, 14), g.cone(0.15, 0.2, s * 0.6, 0.42, 0.06, C.schnee, WEISS, 14);
    g.beam([0, 0.2, -0.56], [0, 1.2, -0.56], 0.018, C.holz, HOLZ);
    g.box(0.36, 0.22, 0.015, 0.19, 0.96, -0.56, C.rot, { ...STOFF, ry: 0.15 });
  },
  detail: (g) => {
    punkt(g, 0.06, 0.2, 1.07, -0.548, C.weiss);
    // Vorrat
    for (const [n, y] of [[3, 0], [2, 1], [1, 2]] as const) for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) g.ball(0.062, (i - (n - 1) / 2) * 0.125, 0.055 + y * 0.09, (k - (n - 1) / 2) * 0.125 - 0.1, C.schnee, WEISS, 9);
    g.cyl(0.1, 0.075, 0.15, 0.34, 0, 0.1, C.himmel, { ...METALL, snow: 0.6 }, 12);
  },
};

const kugel = (g: Geo, r: number, x: number, y: number, z: number, detail = 16) => void g.ball(r, x, y, z, C.schnee, WEISS, detail);
const auge = (g: Geo, x: number, y: number, z: number, r = 0.022) => void g.ball(r, x, y, z, C.dunkel, KAHL, 7);
const nummer = (g: Geo, x: number): void => {
  g.beam([x, 0, 0.32], [x, 0.34, 0.3], 0.012, C.holz, HOLZ), g.box(0.2, 0.17, 0.02, x, 0.25, 0.32, C.holzDunkel, HOLZ);
};
/** Nummer 1 und 2 stehen links vom Auslauf des Lineals, Nummer 3 rechts davon. `REIHE` rückt die ersten beiden nach hinten. */
const PLATZ = [-1.6, -0.8, 0.88] as const, REIHE = -0.39;
const tiefe = (i: number): number => (i < 2 ? REIHE : 0);
/** Wettbewerb der Schneefiguren, Blick nach Süden zum Gehweg: das Fräulein, der Kopfstand und der spätere Sieger. */
export const wettbewerb: Model = {
  ...still,
  name: 'Wettbewerb der Schneefiguren',
  area: { x0: -2.1, x1: 1.4, z0: -0.72, z1: 0.42, top: 1.35 },
  base: (g) => {
    const [a, b, c] = PLATZ;
    g.at(0, 0, REIHE, 0, () => {
      kugel(g, 0.31, a, 0.26, 0), kugel(g, 0.22, a, 0.68, 0), kugel(g, 0.165, a, 0.98, 0);
      // Kopfstand: der Kopf unten, der Bauch oben
      kugel(g, 0.17, b, 0.17, 0), kugel(g, 0.22, b, 0.5, 0), kugel(g, 0.3, b, 0.94, 0);
    });
    // Nummer 3 ist geschmolzen
    g.cyl(0.33, 0.36, 0.02, c, 0.005, 0.02, 0x9cc4dc, { snow: 0, sz: 0.75 }, 22);
    kugel(g, 0.13, c - 0.13, 0.02, -0.04, 12);
    g.cyl(0.13, 0.14, 0.2, c + 0.08, 0.05, 0, C.dunkel, { ...STOFF, snow: 0, rz: -0.3 }, 16), g.cyl(0.21, 0.21, 0.025, c + 0.1, 0.03, 0, C.dunkel, { ...STOFF, snow: 0, rz: -0.3 }, 18);
  },
  detail: (g) => {
    const [a, b, c] = PLATZ;
    PLATZ.forEach((x, i) => g.at(0, 0, tiefe(i), 0, () => nummer(g, x - 0.3)));
    g.at(0, 0, REIHE, 0, () => {
      // Fräulein: Dutt, Brille, Zeigestock, Knöpfe
      kugel(g, 0.075, a, 1.16, -0.03, 12), g.torus(0.07, 0.016, a, 1.115, -0.02, C.rot, { ...STOFF, rx: Math.PI / 2 });
      for (const s of [-1, 1]) auge(g, a + s * 0.055, 1.01, 0.15), g.torus(0.045, 0.008, a + s * 0.055, 1.01, 0.165, C.messing, METALL);
      g.cone(0.028, 0.16, a, 0.9, 0.23, C.orange, { snow: 0, rx: Math.PI / 2 }, 8);
      times(3, (i) => auge(g, a, 0.58 + i * 0.09, 0.215 - Math.abs(i - 1) * 0.01));
      g.beam([a + 0.18, 0.72, 0.05], [a + 0.42, 0.88, 0.14], 0.013, C.holzDunkel, KAHL), g.beam([a + 0.42, 0.88, 0.14], [a + 0.56, 1.32, 0.2], 0.01, C.holz, KAHL), g.beam([a - 0.18, 0.72, 0.05], [a - 0.32, 0.55, 0.16], 0.013, C.holzDunkel, KAHL);
      // Kopfstand: Gesicht verkehrt herum, Stiefel in der Luft, Schal hängt nach unten
      for (const s of [-1, 1]) auge(g, b + s * 0.06, 0.13, 0.155), g.beam([b + s * 0.19, 0.46, 0.05], [b + s * 0.33, 0.02, 0.12], 0.014, C.holzDunkel, KAHL);
      g.cone(0.028, 0.16, b, 0.1, 0.24, C.orange, { snow: 0, rx: Math.PI / 2 }, 8), times(5, (i) => auge(g, b + (i - 2) * 0.034, 0.235 - Math.abs(i - 2) * 0.012 + 0.0, 0.158, 0.011));
      for (const s of [-1, 1]) g.cyl(0.05, 0.055, 0.2, b + s * 0.11, 1.18, 0, C.rot, { ...STOFF, snow: 0.5 }, 12), g.box(0.1, 0.07, 0.18, b + s * 0.11, 1.36, 0.04, C.rot, { ...STOFF, snow: 0.8 });
      g.torus(0.165, 0.035, b, 0.325, 0, C.gruen, { ...STOFF, rx: Math.PI / 2 }), g.box(0.08, 0.26, 0.03, b + 0.13, 0.05, 0.17, C.gruen, { ...STOFF, rz: 0.15 });
    });
    // Nummer 3: Rübe, zwei Kohlen, Knöpfe in der Pfütze und die Schleife des Siegers
    g.cone(0.03, 0.2, c - 0.2, 0.03, 0.17, C.orange, { snow: 0, rz: 1.45, ry: 0.5 }, 8), auge(g, c - 0.04, 0.035, 0.2), auge(g, c - 0.28, 0.035, 0.02), times(3, (i) => auge(g, c + 0.08 + i * 0.08, 0.035, 0.21 - i * 0.03));
    g.beam([c + 0.22, 0.03, -0.12], [c + 0.44, 0.03, 0.1], 0.013, C.holzDunkel, KAHL);
    g.at(c + 0.34, 0.5, 0.28, 0, () => {
      g.beam([0, -0.5, -0.03], [0, 0, -0.03], 0.013, C.holz, HOLZ);
      times(10, (i) => g.box(0.07, 0.07, 0.012, Math.cos(i * 0.628) * 0.105, Math.sin(i * 0.628) * 0.105 - 0.035, -0.01, C.messing, { snow: 0, rz: i * 0.628 + 0.785 }));
      punkt(g, 0.1, 0, 0, 0.004, C.rot);
      for (const s of [-1, 1]) g.box(0.055, 0.22, 0.01, s * 0.045, -0.28, -0.015, C.rot, { snow: 0, rz: s * 0.2 });
    });
  },
  signs: [
    ...PLATZ.map((x, i) => ({ text: String(i + 1), w: 0.17, h: 0.14, o: { bg: '#f1e7cf', fg: '#2a2118', border: '', px: 200 }, at: [x - 0.3, 0.335, tiefe(i) + 0.333] as const, ry: 0 })),
    { text: '1.', w: 0.13, h: 0.11, o: { bg: '#c8302a', fg: '#f6e3a8', border: '', px: 220 }, at: [PLATZ[2] + 0.34, 0.5, 0.29], ry: 0 },
  ],
};
