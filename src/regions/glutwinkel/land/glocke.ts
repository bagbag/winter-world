/** Frühlingsglocke: eine Käseglocke aus Streben, unter der die Warmleitung einen Kirschbaum in Blüte hält. */
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { mix } from '../../flaechen.ts';
import { C, DRY, polar, sparrow, spin, type P2 } from '../grosser-ofen/kit.ts';

const R = 5.15, FOOT = 0.5, WALL = 4.6;
/** Hell nach dunkel */
const ROSA = [0xffdde6, 0xf9b9cd, 0xf096b4, 0xdf7499] as const;
const STREBE = 0xdce9ec;
/** Höhe des Rasens unter der Glocke */
const lawn = (r: number): number => FOOT + 0.62 * Math.max(0, 1 - (r / 5) ** 2);

/** Äste: von, nach, Dicke. An ihren Enden sitzen die Blüten. */
const ASTE: readonly (readonly [V3, V3, number])[] = [
  [[0, 0.7, 0], [0.12, 2.5, 0.05], 0.34], [[0.12, 2.5, 0.05], [-1.35, 4.3, 0.35], 0.2], [[0.12, 2.5, 0.05], [1.5, 4.2, -0.25], 0.21], [[0.12, 2.4, 0.05], [0.25, 5.1, -0.35], 0.2], [[0.12, 2.7, 0.05], [0.5, 4, 1.3], 0.15],
  [[-1.35, 4.3, 0.35], [-2.5, 5.1, -0.1], 0.11], [[1.5, 4.2, -0.25], [2.6, 5, 0.4], 0.11], [[0.25, 5.1, -0.35], [-0.3, 6.6, -0.2], 0.12],
];
const WOLKEN: readonly (readonly [x: number, y: number, z: number, r: number, n: number])[] = [
  [-1.9, 5, 0.3, 1.45, 23], [1.9, 5, 0, 1.5, 23], [0, 6.5, -0.3, 1.6, 26], [0.4, 4.9, 1.5, 1.15, 17], [0, 5.3, -1.6, 1.3, 16],
];
/** Blütenbüschel: x, y, z, Halbmesser, Ton, Drehung. Unten im Schatten dunkler, oben hell. */
const BLUETEN = (() => {
  const rng = makeRng(404);
  return WOLKEN.flatMap(([x, y, z, r, n]) => Array.from({ length: n }, (_, i) => {
    // Goldener Winkel: gleichmäßig verteilt, ohne dass zwei Büschel zusammenfallen
    const u = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + rng() * 0.5, q = Math.sqrt(1 - u * u) * r * (0.72 + rng() * 0.3);
    return [x + Math.cos(a) * q, y + u * r * 0.62, z + Math.sin(a) * q, 0.34 + rng() * 0.22, Math.min(3, Math.max(0, Math.floor((1 - u) * 1.5 + rng() * 1.4))), a] as const;
  }));
})();
/**
 * Die Haube als Gerippe aus feinen Streben. Scheiben wären ein eigenes Netz mit eigenem Material und damit weitere
 * Zeichenaufrufe; Streben, Reifen und die Schneekappe oben reichen, damit man das Glas dazwischen mitdenkt.
 */
function haube(g: Geo): void {
  const rib: P2[] = [[R, FOOT + 0.1], [R, WALL]];
  for (let i = 1; i <= 4; i++) { const a = (i / 5) * (Math.PI / 2); rib.push([Math.cos(a) * R, WALL + Math.sin(a) * R]); }
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    for (let i = 1; i < rib.length; i++) g.beam(polar(rib[i - 1]![0], rib[i - 1]![1], a), polar(rib[i]![0], rib[i]![1], a), 0.05, STREBE, DRY);
  }
  for (const [r, y] of [rib[1]!, rib[3]!]) g.torus(r, 0.05, 0, y, 0, STREBE, { rx: Math.PI / 2, snow: 0 });
  const cap: P2[] = [];
  for (let i = 0; i <= 4; i++) { const a = Math.PI / 2 - 0.42 + (i / 4) * 0.42; cap.push([Math.cos(a) * (R + 0.07), WALL + Math.sin(a) * (R + 0.07)]); }
  spin(g, cap, 0xf4f8fb, { seg: 28, soft: true, snow: 1, wave: (a) => 1 + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 8 + 1) });
}
/** Krokus: drei Blätter Farbe, ein Tupfer Grün */
export function krokus(g: Geo, x: number, y: number, z: number, color: number, k = 1): void {
  g.cone(0.03 * k, 0.2 * k, x, y, z, 0x5f8f3f, DRY, 3);
  g.cyl(0.085 * k, 0.03 * k, 0.15 * k, x, y + 0.15 * k, z, color, DRY, 5);
}

export const fruehling: Model = {
  name: 'Frühlingsglocke', area: { x0: -5.9, x1: 5.9, z0: -5.9, z1: 5.9, top: 11.6 },
  base: (g) => {
    // Käsebrett
    spin(g, [[5.9, -0.25], [5.9, 0.28], [5.72, 0.46], [5.2, 0.5], [4.9, 0.5]], C.holz, { seg: 40, snow: 0.35, stuff: 'holz' });
    spin(g, [[5.02, 0.48], [4, lawn(4)], [2.6, lawn(2.6)], [1.2, lawn(1.2)], [0, lawn(0)]], 0x7da548, { seg: 24, soft: true, snow: 0, shade: (a, _y, r) => mix(0x6f9a40, 0x9cba58, 0.5 + 0.5 * Math.sin(a * 5 + r * 2.3)) });
    for (const [a, b, r] of ASTE) g.beam(a, b, r, 0x5a3d33, DRY);
    for (const [x, y, z, r, tone, turn] of BLUETEN) g.ball(r, x, y, z, ROSA[tone]!, { snow: 0, glow: 0.14, sy: 0.78, ry: turn, rx: turn * 0.3 }, 5);
    haube(g);
    // Messingrand, Knauf und die kleine Sonne darunter
    spin(g, [[R + 0.26, FOOT - 0.05], [R + 0.24, FOOT + 0.14], [R + 0.13, FOOT + 0.18]], C.messing, { seg: 40, snow: 0.15 });
    spin(g, [[0.55, WALL + R - 0.06], [0.42, WALL + R + 0.12], [0.24, WALL + R + 0.42], [0.5, WALL + R + 0.8], [0.52, WALL + R + 1.05], [0.3, WALL + R + 1.32], [0, WALL + R + 1.38]], C.messing, { seg: 16, soft: true, snow: 0.5 });
    g.beam([0, WALL + R, 0], [0, WALL + R - 0.9, 0], 0.03, C.eisen, DRY).ball(0.34, 0, WALL + R - 1.2, 0, 0xffe3a6, { snow: 0, glow: 2.2 }, 12);
  },
  detail: (g) => {
    const rng = makeRng(77), on = (a: number, r: number): V3 => { const [x, , z] = polar(r, 0, a); return [x, lawn(r) - 0.02, z]; };
    for (let i = 0; i < 44; i++) { const p = on(rng() * TAU, 1 + Math.sqrt(rng()) * 3.7); krokus(g, ...p, [0x7b56b0, 0xf2c53d, 0xf4effa, 0x9a78cc][i % 4]!, 1.1); }
    // Blütenblätter im Gras
    for (let i = 0; i < 80; i++) { const [x, y, z] = on(rng() * TAU, Math.sqrt(rng()) * 4); g.cyl(0.06, 0.06, 0.012, x, y + 0.04, z, ROSA[i % 4]!, { snow: 0, rx: rng() * 0.6 }, 4); }
    // Einzelne offene Blüten auf den Büscheln, der Kamera zugewandt
    BLUETEN.forEach(([x, y, z, r], i) => { if (z > -0.8 && i % 2) g.cyl(0.11, 0.03, 0.06, x + (rng() - 0.5) * r, y + r * 0.3, z + r * 0.8, i % 6 === 1 ? 0xffc2d3 : 0xfff3f5, { snow: 0, rx: 1.1 }, 5); });
    // Liegestuhl nach Süden. Der Platz ist reserviert, seit November.
    g.at(2.5, lawn(3.4), 2.5, 0.55, () => {
      for (const s of [-1, 1]) g.beam([s * 0.42, 0.02, 0.75], [s * 0.42, 1.2, -0.72], 0.04, C.holz, DRY).beam([s * 0.354, 0.02, -0.6], [s * 0.354, 0.72, 0.2], 0.035, C.holzDunkel, DRY);
      for (let i = 0; i < 6; i++) g.box(0.13, 0.03, 1.62, -0.325 + i * 0.13, 0.52, 0, i % 2 ? 0xf4efe4 : 0x3f8f8a, { rx: 0.66, snow: 0 });
      g.box(0.6, 0.02, 0.4, 0, 0.44, 0.5, 0xe9c65a, { rx: 0.66, snow: 0 });
      g.cyl(0.24, 0.24, 0.04, 0.85, 0.42, 0.1, C.holz, DRY, 10).cyl(0.03, 0.03, 0.42, 0.85, 0, 0.1, C.holzDunkel, DRY, 5).cyl(0.075, 0.06, 0.22, 0.85, 0.46, 0.1, 0xf2d667, DRY, 8);
    });
    sparrow(g, 0.9, 4.28, 0.05, 0.6); sparrow(g, 0.62, 4.16, 1.1, -0.4);
    // Nistkasten und Gießkanne
    g.box(0.42, 0.5, 0.36, 0.02, 2, 0.42, C.holz, DRY).box(0.56, 0.06, 0.52, 0.02, 2.5, 0.44, 0xb5463a, { snow: 0, rx: 0.2 }).cyl(0.08, 0.08, 0.02, 0.02, 2.2, 0.6, C.russ, { snow: 0, rx: Math.PI / 2 }, 8);
    g.at(-2.7, lawn(3.3), 2, 0.4, () => { g.cyl(0.24, 0.27, 0.42, 0, 0, 0, 0x4f8f6a, DRY, 11).beam([0.2, 0.1, 0], [0.66, 0.5, 0], 0.045, 0x4f8f6a, DRY).cyl(0.1, 0.05, 0.1, 0.7, 0.48, 0, 0x4f8f6a, { rz: -0.8, snow: 0 }, 8).torus(0.19, 0.03, -0.2, 0.36, 0, 0x3e7355, DRY); });
  },
  parts: [], pose: () => ({}), windows: [], smokes: [],
  lamps: [{ x: 0, y: 8, z: 0, r: 11, color: 0xffe2bd, power: 0.8 }],
  signs: [{ text: 'Frühling. Bitte nicht wecken.', w: 3.6, h: 0.42, o: { bg: '#f3ecd9', fg: '#4c6b2f', px: 110 }, at: [0, 0.9, 5.42], ry: 0, rx: -0.12 }],
};
