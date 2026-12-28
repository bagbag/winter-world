import type { Geo } from '../../../view/geo.ts';
import { C, DRY, dot, jit, line, patch, sheet, turn, type Model, type V3 } from '../salzstollen/kit.ts';
import { BANK, STEIG } from './lage.ts';

/** Halt Oberputz: ein Stapel Gipsplatten, darauf eine Wartehalle aus Gipsbinden. Ursprung ist die Mitte des Bahnsteigs am Boden, das Gleis liegt bei −z. */
const X = (STEIG.x0 + STEIG.x1) / 2, Z = (STEIG.z0 + STEIG.z1) / 2, L = STEIG.x1 - STEIG.x0, D = STEIG.z1 - STEIG.z0, Y = STEIG.y;
export const HALT = { x: X, z: Z } as const;
const KARTON = 0xa9b3ac, bx = BANK.x - X, bz = BANK.z - Z, tx = STEIG.treppe - X, HALLE = 5.8, NAME = 'Oberputz', SCHILD = 66.35 - X;
/** Querschnitt der Halle: hinten hinauf, nach vorn übergebogen wie eine abgenommene Gipsschiene */
const BOGEN: readonly (readonly [z: number, y: number])[] = [[1.36, 0], [1.42, 0.9], [1.4, 1.7], [1.22, 2.35], [0.8, 2.82], [0.2, 3.05], [-0.45, 3.08], [-0.95, 2.98]];
const huelle = (dick: number) => (u: number, v: number): V3 => {
  const j = v * (BOGEN.length - 1), i = Math.min(BOGEN.length - 2, Math.floor(j)), k = j - i, [az, ay] = BOGEN[i]!, [ez, ey] = BOGEN[i + 1]!, l = Math.hypot(ez - az, ey - ay), n = 0.05 * jit(Math.round(u * 12) + Math.round(j) * 13, 5);
  return [bx + (u - 0.5) * HALLE, Y + ay + (ey - ay) * k - ((ez - az) / l) * (dick + n), az + (ez - az) * k + ((ey - ay) / l) * (dick + n)];
};
export const halt: Model = {
  name: 'Halt Oberputz', area: { x0: -L / 2, x1: L / 2, z0: -D / 2, z1: D / 2 + 0.9, top: 4, solid: false },
  base: (g) => {
    // Drei Lagen Gipskarton, die oberste ist noch weiß
    for (let i = 0; i < 3; i++) {
      const e = i * 0.03;
      g.box(L - e, 0.13, D - e, 0, i * 0.2 - 0.02, 0, C.gipsBruch, DRY).box(L - e + 0.03, 0.07, D - e + 0.03, 0, i * 0.2 + 0.11, 0, KARTON, { snow: 0 });
    }
    g.box(L, 0.03, D, 0, Y - 0.03, 0, C.gipsBruch, { snow: 0.35 });
    g.box(L - 0.01, 0.03, 0.16, 0, Y - 0.018, -D / 2 + 0.5, C.salz, DRY);
    for (let i = 0; i < 2; i++) g.box(1.8, 0.2 + i * 0.2, 0.45, tx, 0, D / 2 + 0.675 - i * 0.45, C.gips, { snow: 0.3 });
    // Halle: außen glatt gestrichen, innen sieht man die Wicklung
    sheet(g, 12, 7, huelle(0.12), C.gipsBruch, { flip: true, snow: 0.45, tint: (u, v) => 0.93 + 0.07 * Math.cos(u * 75 + v * 5) });
    sheet(g, 12, 7, huelle(-0.04), C.gipsBruch, { snow: 0, tint: (u, v) => 0.86 + 0.1 * Math.cos(u * 75 + v * 5) });
    for (const s of [-1, 1]) sheet(g, 1, 7, (u, v) => huelle(-0.04 + u * 0.16)(s > 0 ? 1 : 0, v), C.gips, { flip: s < 0, snow: 0 });
    for (const s of [-1, 1]) g.beam([bx + s * 2.6, Y, -0.6], [bx + s * 2.6, Y + 3.05, -0.6], 0.09, C.holz, DRY);
    // Bank aus zwei Lecksteinen
    for (const s of [-1, 1]) g.box(BANK.w / 2 - 0.05, BANK.h, BANK.d, bx + s * BANK.w / 4, Y, bz, s > 0 ? C.salz : C.salzHell, DRY);
    // Namensschild zwischen zwei Spachteln
    for (const s of [-1, 1]) { g.cyl(0.09, 0.09, 1.5, SCHILD + s * 1.15, Y, 1.3, C.holz, DRY, 7); g.box(0.42, 1.25, 0.05, SCHILD + s * 1.15, Y + 1.5, 1.3, C.chrom, { snow: 0.2 }); }
    g.box(2.7, 0.72, 0.1, SCHILD, Y + 1.72, 1.3, C.gipsBruch, { snow: 0.5 });
  },
  detail: (g) => {
    schmiererei(g);
    // Eine Mullbinde ist übrig geblieben und ein Stück weit weggerollt.
    turn(g, [[0.1, 0], [0.3, 0], [0.3, 0.5], [0.1, 0.5]], bx + 3.25, Y + 0.3, 0.4, 0xfaf7ef, { seg: 14, rz: Math.PI / 2, snow: 0 });
    g.box(0.46, 0.012, 1.1, bx + 3, Y, -0.2, 0xfaf7ef, DRY);
    // Fahrplan innen, daneben ein Bild von einem Bein
    g.box(0.8, 1, 0.03, bx - 1.9, Y + 0.95, 1.24, 0xf4f0e2, DRY);
    for (let i = 0; i < 6; i++) patch(g, 0.6 - (i % 3) * 0.12, 0.045, bx - 1.9, Y + 1.8 - i * 0.13, 1.22, i === 2 ? C.faden : C.dunkel, { ry: Math.PI });
    for (let i = 0; i < 24; i++) g.box(0.07, 0.05, 0.07, (jit(i, 31) - 0.5) * (L - 1), Y, (jit(i, 32) - 0.5) * (D - 0.8), i % 2 ? C.salz : C.gipsBruch, { ...DRY, ry: i });
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: bx, y: 2.6, z: 0, r: 5, color: 0xffb48c, power: 0.6 }],
  windows: [], smokes: [],
  signs: [
    ...[0, Math.PI].map((ry) => ({ text: NAME, w: 2.45, h: 0.56, o: { bg: '#f6f1e6', fg: '#2c6670', px: 110 }, at: [SCHILD, Y + 2.08, 1.3 + (ry ? -0.06 : 0.06)] as const, ry })),
    { text: 'Bitte nicht an der Bank lecken', w: 2.7, h: 0.34, o: { bg: '#f6f1e6', fg: '#a23a52', px: 70 }, at: [bx + 0.5, Y + 1.25, 1.2], ry: Math.PI },
    { text: 'Gute Besserung!', w: 2.5, h: 0.5, o: { bg: '#f6f1e6', fg: '#3f78b8', px: 90 }, at: [bx - 1.2, Y + 1.35, 1.585], ry: 0 },
  ],
};
/** Auf einem Gips unterschreiben alle. Auf der Rückseite, damit man es vom Dorf aus sieht. */
function schmiererei(g: Geo): void {
  const w = 1.59, y = Y + 0.95, strich = (p: readonly (readonly [number, number])[], c: number): void => line(g, p.map(([a, b]): V3 => [bx + a, y + b, w]), 0.03, c);
  strich(Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * Math.PI * 2; return [1.1 + 0.42 * Math.sin(t) ** 3, 0.42 + 0.028 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }), C.faden);
  strich(Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI * 2, r = i % 2 ? 0.18 : 0.42; return [2.15 + Math.sin(t) * r, 0.5 + Math.cos(t) * r]; }), 0xd9a02c);
  strich(Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * Math.PI * 2; return [-2.3 + Math.sin(t) * 0.34, -0.3 + Math.cos(t) * 0.34]; }), 0x3f8a5c);
  strich([[-2.46, -0.4], [-2.36, -0.48], [-2.24, -0.48], [-2.14, -0.4]], 0x3f8a5c);
  for (const s of [-1, 1]) dot(g, 0.045, bx - 2.3 + s * 0.12, y - 0.22, w + 0.01, 0x3f8a5c, {}, 6);
  strich([[0.2, -0.45], [0.32, -0.15], [0.42, -0.45], [0.55, -0.15], [0.7, -0.45], [1.5, -0.36]], C.dunkel);
}

/** Wegweiser: Eisstiele an einem Pfosten. `nach` dreht die Schilder in Wegrichtung. */
export const wegweiser = (texte: readonly (readonly [text: string, ry: number])[]): Model => ({
  name: 'Wegweiser', area: { x0: -0.2, x1: 0.2, z0: -0.2, z1: 0.2, top: 3 },
  base: (g) => { g.cyl(0.08, 0.1, 3.1, 0, -0.2, 0, C.holzDunkel, { snow: 0.4 }, 6); texte.forEach(([, ry], i) => g.at(0, 2.3 - i * 0.55, 0, ry, () => g.box(2.5, 0.42, 0.07, 0.9, 0, 0.1, C.holz, { snow: 0.4 }))); },
  detail: () => {}, parts: [], pose: () => ({}), lamps: [], windows: [], smokes: [],
  signs: texte.flatMap(([text, ry], i) => [0.14, 0.055].map((z, k) => ({ text, w: 2.3, h: 0.34, o: { bg: '#c99a5e', fg: '#4c3324', px: 80 }, at: [0.9 * Math.cos(ry) + z * Math.sin(ry), 2.51 - i * 0.55, -0.9 * Math.sin(ry) + z * Math.cos(ry)] as const, ry: k ? ry + Math.PI : ry }))),
});
