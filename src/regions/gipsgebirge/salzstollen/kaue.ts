import type { Geo } from '../../../view/geo.ts';
import { TAU, clamp } from '../../../core/math.ts';
import { C, DRY, LIT, dot, jit, lamp, line, patch, sheet, slab, stick, turn, wire, type Model, type P2 } from './kit.ts';

/** Kaue: eine aufgeklappte Brotdose. Unter dem Deckel hängen die Helme an Fäden, wie es sich im Bergbau gehört. */
const HW = 4, HD = 2.4, H = 3, TILT = 0.46;
const round = (u: number, k = 1): P2 => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU), e = 0.34; return [Math.sign(c) * Math.abs(c) ** e * HW * k, Math.sign(s) * Math.abs(s) ** e * HD * k]; };
const rim = (u: number): number => { const [x, z] = round(u); return z > HD * 0.93 && Math.abs(x) < 3.1 ? 0.34 : H; };
const HOOKS = [-3, -2.15, -1.3, -0.45, 0.4, 1.25, 2.1];
const helmet = (g: Geo, x: number, y: number, z: number, color: number): void => {
  wire(g, [x, y + 0.24, z], [x, y + 1.9, z], 0.012, C.holzTief);
  turn(g, [[0.27, -0.02], [0.25, 0.03], [0.2, 0.05], [0.19, 0.12], [0.12, 0.22], [0, 0.25]], x, y, z, color, { seg: 12, soft: true, snow: 0 });
  turn(g, [[0.19, 0.12], [0.2, 0.04], [0.25, -0.01]], x, y, z, C.holzTief, { seg: 12, snow: 0 });
  g.cyl(0.05, 0.05, 0.06, x, y + 0.08, z + 0.19, LIT, { rx: Math.PI / 2, snow: 0, glow: 1.6 }, 8);
};

export type KaueState = {
  /** Mannschaft unter Tage: Dann fehlen ihre Helme */
  readonly shift: boolean;
  /** Salome ist unter Tage, ihr rosa Helm fehlt */
  readonly salome: boolean;
  /** 0 herabgelassen … 1 unter den Deckel gezogen */
  readonly pull: number;
};

export const kaue: Model<KaueState> = {
  name: 'Kaue',
  area: { x0: -4.6, x1: 5.6, z0: -3, z1: 4, top: 5.9 },
  base: (g) => {
    // Dose: außen Email, innen hell
    sheet(g, 64, 1, (u, v) => { const [x, z] = round(u); return [x, -0.3 + v * (rim(u) + 0.3), z]; }, C.petrol, { snow: 0, flip: true });
    sheet(g, 64, 1, (u, v) => { const [x, z] = round(u, 0.965); return [x, 0.1 + v * (rim(u) - 0.1), z]; }, C.creme, { snow: 0 });
    sheet(g, 64, 1, (u, v) => { const [x, z] = round(u, 1.012 - 0.06 * v); return [x, rim(u) + 0.015, z]; }, C.chrom, { snow: 0.3, flip: true });
    slab(g, Array.from({ length: 48 }, (_, i) => round(i / 48, 0.97)), 0.12, 0, 0.08, 0, C.holz, { rx: Math.PI / 2, snow: 0 });
    // Deckel als Vordach, hinten im Scharnier
    const lid = Array.from({ length: 48 }, (_, i) => round(i / 48, 1.03));
    g.at(0, 0, 0, 0, () => {
      const y = H + Math.sin(TILT) * HD + 0.05, z = -HD + Math.cos(TILT) * HD;
      slab(g, lid, 0.3, 0, y, z, C.petrol, { rx: Math.PI / 2 - TILT, snow: 0.75 });
      slab(g, lid.map(([a, b]) => [a * 0.93, b * 0.9] as const), 0.32, 0, y - 0.02, z, C.creme, { rx: Math.PI / 2 - TILT, snow: 0.75 });
    });
    // Zahnstocher halten den Deckel
    for (const s of [-1, 1]) g.beam([s * 3.55, H, 1.7], [s * 3.55, H + 1.9, 1.55], 0.075, C.holz, DRY);
    // Balken für die Fäden
    g.box(HW * 1.8, 0.12, 0.12, 0, 3.72, -0.2, C.holzDunkel, DRY);
    for (const s of [-1, 1]) g.beam([s * 3.55, H - 0.1, -0.2], [s * 3.55, 3.8, -0.2], 0.06, C.holzDunkel, DRY);
  },
  detail: (g) => {
    // Verschluss, Scharniere, Nietenreihe, Bild auf dem Deckel
    for (const x of [-2.4, 2.4]) g.cyl(0.13, 0.13, 0.9, x, H - 0.45 + 0.02, -HD - 0.08, C.chrom, { rz: Math.PI / 2, snow: 0 }, 9);
    for (let i = 0; i < 32; i++) { const u = i / 32, [x, z] = round(u); if (rim(u) < H) continue; g.ball(0.05, x, H - 0.25, z, C.chrom, DRY, 5); }
    for (const s of [-1, 1]) for (const y of [0.9, 1.5]) g.box(0.05, 0.1, 1.9, s * (HW - 0.01), y, 0, C.creme, DRY);
    // Bank, Mantelhaken mit Mänteln, Stiefelpaare
    g.box(6.4, 0.1, 0.6, -0.4, 0.55, -1.8, C.holz, DRY);
    for (const x of [-3.3, -0.4, 2.5]) g.box(0.12, 0.45, 0.5, x, 0.12, -1.8, C.holzDunkel, DRY);
    g.box(6.4, 0.14, 0.08, -0.4, 2.1, -2.2, C.holzDunkel, DRY);
    for (let i = 0; i < 7; i++) {
      const x = -3.2 + i * 0.92, c = [0x7c4a56, C.petrol, 0x8a6a3c, 0x5c6d7c, 0x9a4b3a, 0x5b6b4a, 0x6d5a80][i]!;
      g.ball(0.05, x, 2.17, -2.12, C.messing, DRY, 6);
      turn(g, [[0.3, 0], [0.24, 0.5], [0.13, 0.92], [0.05, 0.98]], x, 1.12, -2.02, c, { seg: 9, soft: true, snow: 0, sz: 0.55 });
      for (const s of [-1, 1]) { g.beam([x + s * 0.13, 1.95, -2.0], [x + s * 0.27, 1.42, -1.95], 0.06, c, DRY); g.ball(0.09, x + s * 0.13, 0.14, -1.4, 0x2e2522, { snow: 0, sz: 1.6, sy: 0.7 }, 6); g.cyl(0.065, 0.075, 0.24, x + s * 0.13, 0.14, -1.47, 0x3d302a, DRY, 7); }
    }
    // Umlenkung der Fäden und Belegleiste mit Marken
    HOOKS.forEach((x, i) => { dot(g, 0.07, x, 3.78, -0.135, C.messing, undefined, 8); line(g, [[x, 3.8, -0.2], [3.6, 3.62, -1.9 + i * 0.09], [3.74, 1.6, -1.9 + i * 0.09]], 0.01, C.holzTief); g.box(0.1, 0.05, 0.05, 3.74, 1.58, -1.9 + i * 0.09, C.messing, DRY); });
    g.box(0.06, 0.24, 0.85, 3.8, 1.48, -1.63, C.holzDunkel, DRY);
    g.at(3.74, 0, -0.2, -Math.PI / 2, () => {
      g.box(1.7, 1.0, 0.06, 0, 1.3, 0, C.holzTief, DRY);
      for (let i = 0; i < 8; i++) { const x = -0.6 + (i % 4) * 0.4, y = 2.0 - Math.floor(i / 4) * 0.46; g.ball(0.03, x, y + 0.13, 0.05, C.messing, DRY, 5); dot(g, 0.12, x, y, 0.045 + 0.01, i === 0 ? C.salz : C.messing, undefined, 12); }
    });
    // Waschschüssel (Fingerhut-Kanne), Spiegel, Handtuch
    g.at(3.0, 0.12, 0.75, -0.9, () => {
      g.box(0.8, 0.75, 0.55, 0, 0, 0, C.holz, DRY);
      turn(g, [[0.18, 0.75], [0.36, 0.92], [0.38, 0.92], [0.3, 0.86], [0, 0.84]], 0, 0, 0, C.gipsBruch, { seg: 16, snow: 0 });
      g.cyl(0.29, 0.29, 0.01, 0, 0.875, 0, 0x9fc4cc, DRY, 14);
      g.box(0.18, 0.09, 0.12, 0.3, 0.76, 0.2, C.salz, DRY);
    });
    // Pausentisch: angeschnittener Christstollen. Der andere Stollen.
    g.at(-1.7, 0.12, 0.75, 0.1, () => {
      g.box(1.7, 0.09, 0.8, 0, 0.62, 0, C.holz, DRY);
      for (const x of [-0.7, 0.7]) g.box(0.1, 0.62, 0.6, x, 0, 0, C.holzDunkel, DRY);
      stick(g, 1.3, 0.62, 0.04, -0.05, 0.73, 0, C.creme, { rx: -Math.PI / 2, snow: 0 });
      g.ball(0.26, -0.22, 0.8, 0, 0xb9793f, { sx: 1.7, sy: 0.72, sz: 0.85, snow: 0 }, 12);
      g.ball(0.25, -0.22, 0.86, 0, 0xfaf5ec, { sx: 1.66, sy: 0.6, sz: 0.78, snow: 0 }, 12);
      for (let i = 0; i < 2; i++) { g.cyl(0.19, 0.19, 0.05, 0.32 + i * 0.12, 0.6 + 0.09, 0.02, 0xe9c98d, { rz: Math.PI / 2 + 0.5, sx: 0.8, snow: 0 }, 12); }
      for (let i = 0; i < 5; i++) g.ball(0.024, 0.37 + jit(i, 1) * 0.1, 0.78 + jit(i, 2) * 0.14, (jit(i, 3) - 0.5) * 0.2, 0x5a2f22, DRY, 5);
      for (const [x, z, c] of [[0.66, 0.24, C.petrol], [-0.7, -0.24, C.salz], [0.62, -0.22, C.creme]] as const) { g.cyl(0.075, 0.06, 0.13, x, 0.71, z, c, DRY, 9); g.cyl(0.062, 0.062, 0.01, x, 0.83, z, 0x4a2a1c, DRY, 8); }
    });
    for (const [x, z] of [[-2.9, 0.75], [-1.5, 1.6], [-0.4, 0.75]] as const) g.cyl(0.23, 0.21, 0.4, x, 0.12, z, 0xc79a68, DRY, 12);
    // Hängelampen, Trittstufe, Tauschtisch: Käse gegen Salz
    for (const x of [-1.8, 1.9]) { wire(g, [x, 4.2, 0.6], [x, 3.4, 0.6], 0.015, C.eisen); g.cone(0.32, 0.22, x, 3.2, 0.6, C.petrol, DRY, 12); g.ball(0.11, x, 3.2, 0.6, LIT, { snow: 0, glow: 2.8 }, 8); }
    g.box(5, 0.14, 0.7, 0, 0, HD + 0.35, C.gipsBruch, { snow: 0.6 });
    g.at(4.9, 0, 2.6, -0.35, () => {
      g.box(1.1, 0.08, 0.7, 0, 0.6, 0, C.holz, { snow: 0.3 });
      for (const x of [-0.42, 0.42]) g.box(0.08, 0.6, 0.5, x, 0, 0, C.holzDunkel);
      slab(g, [[0, 0], [0.5, 0], [0, 0.32]], 0.3, -0.45, 0.68, 0, 0xf0c04a, { snow: 0.1 });
      for (const [x, y] of [[-0.33, 0.77], [-0.2, 0.74], [-0.36, 0.87]] as const) dot(g, 0.035, x, y, 0.152, 0xc99427, undefined, 8);
      turn(g, [[0.15, 0], [0.2, 0.1], [0.17, 0.26], [0.06, 0.32], [0.1, 0.38], [0, 0.36]], 0.28, 0.68, 0, C.creme, { seg: 9, soft: true, snow: 0.2 });
      patch(g, 0.14, 0.12, 0.28, 0.84, 0.205, C.salz);
      patch(g, 0.4, 0.06, 0, 0.64, 0.352, C.salz);
    });
  },
  parts: [
    { name: 'helme', at: [0, 1.85, -0.2], draw: (g) => HOOKS.forEach((x, i) => helmet(g, x, 0, 0, [C.creme, C.messing, C.petrol, C.creme, 0xb9583f, C.creme, C.messing][i]!)) },
    { name: 'salome', at: [2.95, 1.85, -0.2], draw: (g) => { helmet(g, 0, 0, 0, C.salz); g.cyl(0.05, 0.02, 0.2, 0.17, 0.12, 0, C.messing, { rz: -0.7, snow: 0 }, 7); } },
  ],
  pose: ({ shift, salome, pull }) => { const y = clamp(pull) * 1.25; return { helme: { y, show: !shift }, salome: { y, show: !salome } }; },
  lamps: [lamp(-1.8, 3.1, 0.9, 5, 0.8), lamp(1.9, 3.1, 0.9, 5, 0.8), lamp(0, 2.6, 3.6, 4, 0.4)],
  windows: [],
  signs: [{ text: 'Glück auf', w: 2.6, h: 0.5, o: { bg: '#f0e4cb', fg: '#1f474f', px: 110 }, at: [0, 5.16, 2.23], ry: 0 }],
  smokes: [],
};
