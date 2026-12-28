import type { Geo } from '../../../view/geo.ts';
import { TAU, clamp } from '../../../core/math.ts';
import { C, DRY, brocken, LIT, dot, lamp, patch, sheet, slab, turn, wire, type Model, type P2 } from './kit.ts';

/** Kaue: eine aufgeklappte Brotdose. Unter dem Deckel hängen die Helme an Fäden, wie es sich im Bergbau gehört. Innen: kauenraum.ts. */
export const HW = 4, HD = 2.4, H = 3, TILT = 0.46;
export const round = (u: number, k = 1): P2 => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU), e = 0.34; return [Math.sign(c) * Math.abs(c) ** e * HW * k, Math.sign(s) * Math.abs(s) ** e * HD * k]; };
export const rim = (u: number): number => { const [x, z] = round(u); return z > HD * 0.93 && Math.abs(x) < 3.1 ? 0.34 : H; };
export const HOOKS = [-3, -2.15, -1.3, -0.45, 0.4, 1.25, 2.1];
const helmet = (g: Geo, x: number, y: number, z: number, color: number): void => {
  turn(g, [[0.27, -0.02], [0.25, 0.03], [0.2, 0.05], [0.19, 0.12], [0.12, 0.22], [0, 0.25]], x, y, z, color, { seg: 12, soft: true, snow: 0, stuff: 'metall' });
  turn(g, [[0.19, 0.12], [0.2, 0.04], [0.25, -0.01]], x, y, z, C.holzTief, { seg: 12, snow: 0 });
  g.cyl(0.05, 0.05, 0.06, x, y + 0.08, z + 0.19, LIT, { rx: Math.PI / 2, snow: 0, glow: 1.6 }, 8);
};

/** Die Fäden laufen über den Balken und werden kürzer, wenn die Helme steigen. `faden` reicht eine Einheit weit nach unten. */
const HANG = 1.85, BALKEN = 3.76, faden = (g: Geo, x: number): void => wire(g, [x, 0, 0], [x, -1, 0], 0.012, C.holzTief);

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
    // Dose aus Email
    sheet(g, 64, 1, (u, v) => { const [x, z] = round(u); return [x, -0.3 + v * (rim(u) + 0.3), z]; }, C.petrol, { snow: 0, flip: true });
    sheet(g, 64, 1, (u, v) => { const [x, z] = round(u, 1.012 - 0.06 * v); return [x, rim(u) + 0.015, z]; }, C.chrom, { snow: 0.3, flip: true });
    // Deckel als Vordach, hinten im Scharnier
    const lid = Array.from({ length: 48 }, (_, i) => round(i / 48, 1.03));
    slab(g, lid, 0.3, 0, H + Math.sin(TILT) * HD + 0.05, -HD + Math.cos(TILT) * HD, C.petrol, { rx: Math.PI / 2 - TILT, snow: 0.75 });
    // Zahnstocher halten den Deckel
    for (const s of [-1, 1]) g.beam([s * 3.55, H, 1.7], [s * 3.55, H + 1.9, 1.55], 0.075, C.holz, DRY);
  },
  detail: (g) => {
    // Verschluss, Scharniere, Nietenreihe, Bild auf dem Deckel
    for (const x of [-2.4, 2.4]) g.cyl(0.13, 0.13, 0.9, x, H - 0.45 + 0.02, -HD - 0.08, C.chrom, { rz: Math.PI / 2, snow: 0 }, 9);
    for (let i = 0; i < 32; i++) { const u = i / 32, [x, z] = round(u); if (rim(u) < H) continue; brocken(g, 0.055, x, H - 0.25, z, C.chrom); }
    for (const s of [-1, 1]) for (const y of [0.9, 1.5]) g.box(0.05, 0.1, 1.9, s * (HW - 0.01), y, 0, C.creme, DRY);
    // Trittstufe, Tauschtisch: Käse gegen Salz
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
    { name: 'fäden', at: [0, BALKEN, -0.2], draw: (g) => HOOKS.forEach((x) => faden(g, x)) },
    { name: 'salomes faden', at: [2.95, BALKEN, -0.2], draw: (g) => faden(g, 0) },
    { name: 'helme', at: [0, HANG, -0.2], draw: (g) => HOOKS.forEach((x, i) => helmet(g, x, 0, 0, [C.creme, C.messing, C.petrol, C.creme, 0xb9583f, C.creme, C.messing][i]!)) },
    { name: 'salome', at: [2.95, HANG, -0.2], draw: (g) => { helmet(g, 0, 0, 0, C.salz); g.cyl(0.05, 0.02, 0.2, 0.17, 0.12, 0, C.messing, { rz: -0.7, snow: 0 }, 7); } },
  ],
  pose: ({ shift, salome, pull }) => { const y = clamp(pull) * 1.25, sy = BALKEN - HANG - 0.24 - y; return { helme: { y, show: !shift }, fäden: { sy, show: !shift }, salome: { y, show: !salome }, 'salomes faden': { sy, show: !salome } }; },
  lamps: [lamp(0, 2.6, 3.8, 5, 0.7)],
  windows: [],
  signs: [{ text: 'Glück auf', w: 2.6, h: 0.5, o: { bg: '#f0e4cb', fg: '#1f474f', px: 110 }, at: [0, 5.16, 2.23], ry: 0 }],
  smokes: [],
};
