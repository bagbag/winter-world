import { TAU, makeRng } from '../../../core/math.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bild, kreis, kronkorken, leuchtdiode, platte, zug, type P2 } from './kit.ts';

/** Friedensgeschenke auf einem Schaltkreis. Amtlich handelt es sich um Abwehrmaterial. */
const TOP = 1.02, L = 9.6, T = 3.2;
export type GabenState = { /** Schaukeln der Stoffmaus −1…1 */ readonly maus: number };
const fisch: P2[] = [[0.42, 0], [0.3, 0.14], [0.05, 0.19], [-0.2, 0.07], [-0.42, 0.2], [-0.36, 0], [-0.42, -0.2], [-0.2, -0.07], [0.05, -0.19], [0.3, -0.14]];
const zacken: P2[] = Array.from({ length: 21 }, (_, i) => [i, i % 4 === 2 ? 1 : i % 4 === 0 ? 0.42 : 0.7]);

export const gabentisch: Model<GabenState> = {
  name: 'Tisch der Friedensgeschenke',
  area: { x0: -5.6, x1: 5.6, z0: -2.1, z1: 2.3, top: 4.2 },
  base: (g) => {
    // Schaltkreis mit sechzehn Beinen als Tafel
    g.box(L, 0.5, T, 0, TOP - 0.5, 0, 0x23282c, { snow: 0.12 });
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
      const x = (i - 3.5) * 1.2;
      g.box(0.44, 0.08, 0.36, x, TOP - 0.36, s * (T / 2 + 0.14), C.stahl, { snow: 0.3 });
      g.box(0.44, 0.45, 0.08, x, TOP - 0.76, s * (T / 2 + 0.29), C.stahl, DRY);
      g.box(0.2, 0.6, 0.08, x, 0, s * (T / 2 + 0.29), C.stahl, DRY);
    }
    // Wollknäuel, Paket: die beiden großen Stücke
    g.ball(0.95, -3.5, TOP + 0.9, -0.1, C.rot, { snow: 0.12 }, 20);
    g.box(1.7, 1.25, 1.5, 3.55, TOP, -0.35, C.blau, { ry: 0.22, snow: 0.15 });
  },
  detail: (g) => {
    const rng = makeRng(5);
    // Kerbe und Punkt, wie es sich für einen Baustein gehört
    g.cyl(0.36, 0.36, 0.02, -L / 2 + 0.05, TOP, 0, 0x14181b, DRY, 16);
    g.cyl(0.13, 0.13, 0.02, -L / 2 + 0.6, TOP, 1.1, C.creme, DRY, 10);
    // Fadenlagen auf dem Knäuel, loses Ende über die Kante
    for (let i = 0; i < 16; i++) g.torus(0.955, 0.035, -3.5, TOP + 0.9, -0.1, i % 3 ? 0xb52a25 : 0xdb4a42, { rx: rng() * 3, ry: rng() * 3, snow: 0.08 });
    zug(g, [[-3.0, TOP + 0.3, 0.6], [-2.7, TOP + 0.05, 1.1], [-2.75, TOP + 0.03, 1.62], [-2.7, TOP - 0.5, 1.72], [-2.5, 0.03, 1.8], [-1.9, 0.03, 2.1], [-1.5, 0.03, 1.85]], 0.04, C.rot);
    // Kronkorken mit Sahne
    kronkorken(g, 0.72, 0.3, -1.75, TOP + 0.05, 0.55, 0x3f9a62, C.stahl);
    g.cyl(0.6, 0.6, 0.02, -1.75, TOP + 0.24, 0.55, 0xfffaf0, DRY, 20);
    // Krone aus Goldpapier auf rotem Kissen
    g.ball(0.78, -0.35, TOP + 0.2, -0.35, 0xb52a35, { sy: 0.3, snow: 0.05 }, 16);
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.ball(0.09, -0.35 + s * 0.6, TOP + 0.2, -0.35 + t * 0.6, C.messing, DRY, 8);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU, h0 = zacken[i]![1] * 0.62, h1 = zacken[i + 1]![1] * 0.62, r = 0.44, m = (a + b) / 2;
      g.box(0.15, (h0 + h1) / 2, 0.03, -0.35 + Math.cos(m) * r, TOP + 0.38, -0.35 + Math.sin(m) * r, 0xf0c04a, { ry: Math.PI / 2 - m, snow: 0, glow: 0.12 });
      if (i % 4 === 2) g.ball(0.055, -0.35 + Math.cos(a) * r, TOP + 1.02, -0.35 + Math.sin(a) * r, C.rot, { snow: 0, glow: 0.1 }, 7);
    }
    // Fischkekse auf dem Teller
    g.cyl(0.72, 0.5, 0.07, 1.35, TOP, 0.62, C.creme, { snow: 0.05 }, 20);
    for (let i = 0; i < 7; i++) platte(g, fisch, 0.07, 1.35 + Math.cos(i * 2.4) * 0.22, TOP + 0.08 + i * 0.045, 0.62 + Math.sin(i * 2.4) * 0.18, i % 2 ? 0xd9a25a : 0xc98d46, { ry: i * 1.35, snow: 0.05 });
    // Schleife am Paket
    g.at(3.55, TOP, -0.35, 0.22, () => {
      g.box(0.26, 1.27, 1.52, 0, 0, 0, C.rot, { snow: 0.1 });
      g.box(1.72, 1.27, 0.26, 0, 0, 0, C.rot, { snow: 0.1 });
      for (const s of [-1, 1]) {
        g.torus(0.27, 0.075, s * 0.28, 1.45, 0, C.rot, { rz: s * 0.5, sy: 0.72, snow: 0.1 });
        g.box(0.2, 0.05, 0.62, s * 0.24, 1.27, 0.42, C.rot, { ry: s * 0.5, snow: 0.1 });
      }
      g.ball(0.13, 0, 1.38, 0, 0xa5281f, DRY, 9);
    });
    // Brief mit Herz, Bild eines Kindes, Kätzchenkraut
    g.box(0.9, 0.03, 0.6, 2.35, TOP, 1.15, C.papier, { ry: -0.25, snow: 0 });
    platte(g, [[0, -0.13], [0.14, 0.02], [0.13, 0.1], [0.06, 0.13], [0, 0.07], [-0.06, 0.13], [-0.13, 0.1], [-0.14, 0.02]].map(([x, y]): P2 => [x!, -y!]), 0.03, 2.35, TOP + 0.025, 1.15, C.rot, { ry: -0.25, snow: 0 });
    g.at(1.75, TOP, -0.75, -0.12, () => {
      g.box(1.15, 0.95, 0.05, 0, 0, 0, C.holz, { snow: 0.3 });
      g.box(1.0, 0.8, 0.03, 0, 0.07, 0.03, C.papier, DRY);
      const o = {};
      bild(g, kreis(0.24, -0.1, 0.4, 14, 0.2), 0, 0, 0.05, C.fell, o);
      for (const s of [-1, 1]) bild(g, [[-0.1 + s * 0.17 - 0.08, 0.52], [-0.1 + s * 0.17 + 0.08, 0.52], [-0.1 + s * 0.19, 0.72]], 0, 0, 0.055, C.fell, o);
      bild(g, kreis(0.07, 0.3, 0.25, 8, 0.12), 0, 0, 0.055, C.blau, o);
      bild(g, kreis(0.06, 0.3, 0.44, 8), 0, 0, 0.055, 0xe8b48c, o);
    });
    g.cyl(0.34, 0.26, 0.42, 0.55, TOP, -1.0, 0xc8743c, { snow: 0.1 }, 14);
    for (let i = 0; i < 16; i++) {
      const a = rng() * TAU, r = 0.12 + rng() * 0.3, h = 0.4 + rng() * 0.45;
      g.beam([0.55, TOP + 0.4, -1], [0.55 + Math.cos(a) * r, TOP + 0.4 + h, -1 + Math.sin(a) * r], 0.02, 0x4f8a4a, DRY);
      g.ball(0.085, 0.55 + Math.cos(a) * r, TOP + 0.4 + h, -1 + Math.sin(a) * r, 0x6aa85c, { sy: 0.7, snow: 0.2 }, 6);
    }
    // Galgen für die Stoffmaus, zwei Lichter
    zug(g, [[-4.55, TOP, -1.2], [-4.55, TOP + 2.55, -1.2], [-4.3, TOP + 2.75, -1.0], [-3.9, TOP + 2.8, 0.2], [-3.9, TOP + 2.7, 1.4]], 0.05, C.stahl);
    for (const s of [-1, 1]) leuchtdiode(g, s * (L / 2 + 0.55), 1.2, 1.9, 0xffb040, 0.8);
  },
  parts: [
    {
      name: 'maus', at: [-3.9, TOP + 2.7, 1.4],
      draw: (g) => {
        g.beam([0, 0, 0], [0, -1.15, 0], 0.018, C.creme, DRY);
        const y = -1.5;
        g.ball(0.36, 0, y, 0, 0x9aa3ab, { sz: 1.5, snow: 0 }, 14);
        g.ball(0.07, 0, y, 0.55, C.rosa, DRY, 8);
        for (const s of [-1, 1]) {
          g.ball(0.17, s * 0.2, y + 0.3, 0.22, 0x9aa3ab, { sz: 0.35, snow: 0 }, 10);
          g.ball(0.11, s * 0.2, y + 0.3, 0.27, C.rosa, { sz: 0.35, snow: 0 }, 8);
          g.ball(0.045, s * 0.16, y + 0.1, 0.44, C.schwarz, DRY, 7);
          for (const t of [-1, 1]) g.beam([s * 0.05, y - 0.02, 0.52], [s * 0.42, y - 0.02 + t * 0.09, 0.5], 0.01, C.creme, DRY);
        }
        zug(g, [[0, y, -0.5], [0.12, y - 0.12, -0.75], [-0.05, y - 0.28, -0.95], [0.12, y - 0.42, -1.1]], 0.03, C.rosa);
        for (let i = 0; i < 4; i++) g.beam([-0.06, y + 0.35, -0.3 + i * 0.13], [0.06, y + 0.36, -0.25 + i * 0.13], 0.014, C.rot, DRY);
      },
    },
  ],
  pose: (s) => ({ maus: { rz: s.maus * 0.3, rx: s.maus * 0.12, ry: s.maus * 0.8 } }),
  lamps: [-1, 1].map((s) => ({ x: s * (L / 2 + 0.3), y: 2.4, z: 1.2, r: 4.4, color: 0xffb765, power: 0.6 })),
  windows: [], smokes: [],
  // Vor den Beinen, sonst verdecken sie die untere Hälfte
  signs: [{ text: 'ABWEHRMATERIAL', w: 3.1, h: 0.42, o: { bg: '#23282c', fg: '#e9e2d0', px: 128, border: '' }, at: [0.6, TOP - 0.3, T / 2 + 0.35], ry: 0 }],
};
