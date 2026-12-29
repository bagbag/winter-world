import { noise2 } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE, type Model, type Part } from '../../model.ts';
import { C, DRY, STEINE, fieldstones, gable, iceLantern, icicles, lampAt, lantern, logs, model, planks, shingles, slab, snowPad, stone, tris, turned } from './kit.ts';

/* ================================================================ Brunnen */
export type BrunnenState = { /** Länge des Eisbarts, 0 nach Tauwetter, 1 im tiefen Frost */ readonly bart: number; readonly t: number };
/** Steinerner Kopf mit Schneemütze speit in einen Einbaum, dabei wächst ihm ein Bart aus Eis. */
/** Bogenpunkte zwischen zwei Winkeln in Vielfachen von π */
const arc = (r: number, a: number, b: number) => Array.from({ length: 9 }, (_, i): readonly [number, number] => { const t = Math.PI * (a + ((b - a) * i) / 8); return [Math.cos(t) * r, Math.sin(t) * r]; });
/** Querschnitt des Einbaums, Mitte bei 0 */
const HOLLOW = [...arc(0.42, 0.9, 2.1), ...arc(0.31, 2.02, 0.98)];
const FACE = { y: 1.32, z: -0.36 };
export const brunnen: Model<BrunnenState> = model<BrunnenState>({
  name: 'brunnen',
  area: { x0: -1.12, x1: 1.12, z0: -1.22, z1: 1.02, top: 2.0 },
  base: (g) => {
    g.cyl(1.02, 1.08, 0.24, 0, -0.14, -0.1, C.steinDunkel, { snow: 0.5 }, 14);
    // Säule mit Kopf
    g.box(0.62, 0.95, 0.46, 0, 0.05, -0.6, C.stein, { snow: 0.3 });
    g.box(0.74, 0.12, 0.56, 0, 0.94, -0.6, C.steinWarm, { snow: 0.3 });
    g.ball(0.38, 0, FACE.y + 0.05, -0.6, C.steinWarm, { snow: 0, sy: 1.12, sz: 0.88 }, 14);
    snowPad(g, 0.78, 0.68, 0.3, 0, 1.6, -0.62, { seed: 2 });
    // Einbaum
    slab(g, HOLLOW, 1.9, -0.95, 0.4, 0.22, C.holz, { ry: Math.PI / 2, snow: 0.35 });
    for (const x of [-0.93, 0.83]) slab(g, arc(0.4, 0.92, 2.08), 0.1, x, 0.4, 0.22, C.holzHell, { ry: Math.PI / 2, snow: 0.3 });
    g.box(1.66, 0.02, 0.6, 0, 0.46, 0.22, C.eis, { snow: 0.1, glow: 0.12 });
  },
  detail: (g) => {
    for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2; stone(g, 0.4, 0.2, 0.09, Math.sin(a) * 1.0, -0.08, -0.1 + Math.cos(a) * 1.0, STEINE[i % 5]!, 0, { ry: a }); }
    g.at(-0.31, 0.1, -0.37, 0, () => fieldstones(g, 0.62, 0.82, 4, { size: 0.24, out: 0.03 }));
    // Gesicht: Augen zu, Nase rot vom Frost, gespitzter Mund
    const y = FACE.y, z = FACE.z + 0.1;
    g.at(0, y, z, 0, () => {
      g.ball(0.085, 0, 0.04, 0.03, 0xb98a78, { snow: 0, sy: 1.1 }, 8);
      for (const s of [-1, 1]) {
        g.ball(0.075, s * 0.19, -0.05, -0.03, 0xb08b7a, { snow: 0, sz: 0.6 }, 7);
        for (let i = 0; i < 4; i++) { const a = Math.PI * (1.12 + i * 0.19), b = Math.PI * (1.12 + (i + 1) * 0.19); g.beam([s * 0.145 + Math.cos(a) * 0.065, 0.15 + Math.sin(a) * 0.05, -0.005], [s * 0.145 + Math.cos(b) * 0.065, 0.15 + Math.sin(b) * 0.05, -0.005], 0.013, 0x3d3833, DRY); }
        g.beam([s * 0.06, 0.225, 0.01], [s * 0.24, 0.24, -0.05], 0.03, 0xe2eaf2, DRY);
        g.ball(0.07, s * 0.37, 0.02, -0.22, C.steinWarm, { snow: 0, sx: 0.5 }, 7);
      }
      g.torus(0.055, 0.022, 0, -0.13, 0.015, 0x6a5f55, DRY);
      g.beam([0, -0.13, -0.05], [0, -0.15, 0.14], 0.03, C.eisen, DRY);
    });
    // Zuber, Kelle, Jahreszahl auf dem Trog, Eis am Rand
    for (const x of [-0.65, 0.59]) slab(g, [...arc(0.445, 0.92, 2.08), ...arc(0.41, 2.08, 0.92)], 0.06, x, 0.4, 0.22, C.eisen, { ry: Math.PI / 2, snow: 0 });
    for (const x of [-0.55, 0.55]) g.box(0.24, 0.22, 0.6, x, -0.05, 0.22, C.steinDunkel, { snow: 0.3 });
    icicles(g, [-0.92, 0.5, 0.645], [0.92, 0.5, 0.645], 13, 0.26, 7);
    snowPad(g, 0.5, 0.22, 0.09, 0.5, 0.475, 0.36, { n: 8 });
    turned(g, [[0.15, 0], [0.18, 0.26], [0.155, 0.26], [0.15, 0.2], [0, 0.2]], 0.86, 0.1, -0.5, C.holzHell, DRY, 10);
    for (const yy of [0.17, 0.3]) g.torus(0.17, 0.012, 0.86, yy, -0.5, C.eisen, { rx: Math.PI / 2, snow: 0 });
    iceLantern(g, -0.86, 0.1, -0.52);
  },
  parts: [
    {
      name: 'bart', at: [0, FACE.y - 0.13, FACE.z + 0.1],
      draw: (g) => {
        // Schnauzer und drei Lagen Zapfen
        for (const s of [-1, 1]) { g.cone(0.045, 0.24, s * 0.09, -0.06, 0.03, 0xe4f3fb, { rz: -s * 1.9, snow: 0, glow: 0.1 }, 6); }
        for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) {
          const u = i / (8 - r) - 0.5, l = (0.62 - Math.abs(u) * 0.62) * (0.75 + noise2(i * 3.1, r * 2.7) * 0.5) + 0.1;
          g.cone(0.05 - r * 0.006, -l, u * 0.52, -0.03 - Math.abs(u) * -0.12 - r * 0.02, -0.08 + r * 0.045 - Math.abs(u) * 0.12, [C.eis, 0xd8eef6, 0x9fcfe4][(i + r) % 3]!, { snow: 0, glow: 0.1 }, 6);
        }
      },
    },
    { name: 'strahl', at: [0, FACE.y - 0.15, FACE.z + 0.24], draw: (g) => { const p = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [0, -0.68 * t * t, 0.34 * t]; }); for (let i = 1; i < 7; i++) g.beam(p[i - 1]!, p[i]!, 0.02 + i * 0.0015, 0xc8ecf8, { snow: 0, glow: 0.35 }); } },
    { name: 'ring', at: [0, 0.49, 0.22], draw: (g) => { g.torus(0.13, 0.012, 0, 0, 0, 0xe4f6fc, { rx: Math.PI / 2, snow: 0, glow: 0.3 }); } },
  ],
  pose: ({ bart, t }) => ({
    bart: { sx: 0.7 + 0.3 * bart, sy: Math.max(0.12, bart), sz: 0.8 + 0.2 * bart },
    strahl: { sx: 1 + Math.sin(t * 17) * 0.12, sz: 1 + Math.sin(t * 2.3) * 0.04 },
    ring: { sx: 0.4 + ((t * 0.8) % 1) * 1.2, sz: 0.4 + ((t * 0.8) % 1) * 0.7, sy: 1, y: -((t * 0.8) % 1) * 0.012 },
  }),
  lamps: [lampAt(0, 1, 0.5, 3.2, 0.5)],
});

/* ============================================================== Backofen */
export type OfenState = { readonly glut: number; /** 0 zu, 1 offen */ readonly tuer: number; /** 0 am Tisch, 1 tief im Ofen */ readonly schieber: number; /** fertige Laibe auf dem Brett, 0 bis 6 */ readonly brote: number };
const brot = (g: Geo): void => { g.ball(0.13, 0, 0.06, 0, 0xb87432, { sy: 0.62, sx: 1.2, snow: 0 }, 9); for (const s of [-1, 0, 1]) g.box(0.02, 0.012, 0.13, s * 0.06, 0.135, 0, 0xf0d9ab, { ry: 0.5, snow: 0 }); };
const DOME = { y: 0.78, z: -0.1 };
export const backofen: Model<OfenState> = model<OfenState>({
  name: 'backofen',
  area: { x0: -1.1, x1: 1.75, z0: -0.95, z1: 2.3, top: 2.4 },
  base: (g) => {
    g.box(1.8, 1.02, 1.62, 0, -0.24, -0.08, C.steinDunkel, { snow: 0.4 });
    // Kuppel ist warm, dort bleibt nichts liegen
    turned(g, [[0.8, 0], [0.8, 0.16], [0.74, 0.4], [0.58, 0.62], [0.34, 0.77], [0, 0.83]], 0, DOME.y, DOME.z, 0xc99a6c, DRY, 16);
    g.box(0.8, 0.68, 0.36, 0, DOME.y, 0.58, C.steinWarm, { snow: 0.3 });
    g.box(0.36, 0.85, 0.34, 0, DOME.y + 0.6, 0.52, C.steinWarm, { snow: 0.2 });
    g.box(0.5, 0.09, 0.46, 0, DOME.y + 1.43, 0.52, C.steinDunkel);
    g.box(0.46, 0.4, 0.02, 0, DOME.y + 0.03, 0.765, 0x1a0f0a, DRY);
    // Brottisch
    g.box(0.72, 0.07, 1.0, 1.36, 0.68, 0.2, C.holzHell, { snow: 0 });
  },
  detail: (g) => {
    g.at(-0.9, -0.2, 0.73, 0, () => fieldstones(g, 0.42, 0.94, 5));
    g.at(0.48, -0.2, 0.73, 0, () => fieldstones(g, 0.42, 0.94, 6));
    g.at(-0.5, 0.52, 0.73, 0, () => fieldstones(g, 1.0, 0.22, 7));
    for (const s of [-1, 1]) g.at(s * 0.9, -0.2, -0.08, (s * Math.PI) / 2, () => g.at(-0.81, 0, 0, 0, () => fieldstones(g, 1.62, 0.94, 8 + s)));
    // Holzfach unter dem Ofen
    g.box(0.94, 0.5, 0.02, 0, 0, 0.735, 0x1a0f0a, DRY);
    logs(g, 0.9, 0.46, 0.2, -0.45, 0, 0.72, 2, 0.075);
    // Bogen über dem Ofenloch
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI; g.box(0.13, 0.13, 0.07 + (i % 2) * 0.008, Math.cos(a) * 0.29, DOME.y + 0.24 + Math.sin(a) * 0.25, 0.77, i % 2 ? 0xa55a3c : 0x8f4a33, { rz: a - Math.PI / 2, snow: 0.1 }); }
    for (const s of [-1, 1]) g.box(0.13, 0.28, 0.07, s * 0.29, DOME.y, 0.77, 0x9a5238, DRY);
    g.box(1.0, 0.07, 0.3, 0, DOME.y - 0.06, 0.86, C.stein, DRY);
    // Fugen der Kuppel
    for (let r = 1; r < 5; r++) { const h = [0.16, 0.4, 0.62, 0.77][r - 1]!, q = [0.8, 0.74, 0.58, 0.34][r - 1]!; g.torus(q, 0.012, 0, DOME.y + h, DOME.z, 0xa87a50, { rx: Math.PI / 2, snow: 0 }); }
    snowPad(g, 1.75, 0.3, 0.12, 0, DOME.y, -0.76, { n: 12 });
    // Tischbeine, Tuch, Mehlsack, Bank zum Aufwärmen
    for (const x of [1.06, 1.66]) for (const z of [-0.2, 0.6]) g.box(0.07, 0.75, 0.07, x, -0.05, z, C.holzDunkel, DRY);
    g.box(0.62, 0.012, 0.9, 1.36, 0.75, 0.2, WARE.mehl, DRY);
    for (let i = 0; i < 6; i++) g.box(0.05, 0.13, 0.013, 1.12 + i * 0.096, 0.63, 0.7, i % 2 ? WARE.band : WARE.mehl, DRY);
    turned(g, [[0.16, 0], [0.2, 0.12], [0.18, 0.32], [0.1, 0.42], [0.13, 0.5], [0, 0.47]], 1.36, -0.02, -0.55, WARE.mehl, { snow: 0.3 }, 9);
    g.box(0.16, 0.14, 0.015, 1.36, 0.12, -0.35, 0xb98a4c, DRY);
    for (let i = 0; i < 4; i++) g.beam([-1.0 - 0.04, 0.02 + i * 0.001, -0.6 + i * 0.05], [-0.94, 1.35 - i * 0.16, -0.5 + i * 0.09], 0.02, [C.holzHell, C.eisen, C.holzHell, C.holz][i]!, DRY);
    icicles(g, [-0.24, DOME.y + 1.43, 0.75], [0.24, DOME.y + 1.43, 0.75], 4, 0.12, 2);
  },
  parts: [
    { name: 'glut', at: [0, DOME.y + 0.03, 0.775], draw: (g) => { g.box(0.42, 0.3, 0.01, 0, 0, 0, 0xd2521a, { glow: -1.4, snow: 0 }); for (let i = 0; i < 5; i++) g.cone(0.06, 0.16 + (i % 2) * 0.09, -0.15 + i * 0.075, 0, 0.012, i % 2 ? 0xffc04a : C.glut, { glow: -3, snow: 0, sz: 0.2 }, 5); } },
    { name: 'tür', at: [-0.25, DOME.y + 0.02, 0.8], draw: (g) => { g.box(0.48, 0.4, 0.03, 0.24, 0, 0, C.eisen, DRY); for (const y of [0.08, 0.3]) g.box(0.34, 0.035, 0.02, 0.2, y, 0.022, 0x4b5258, DRY); g.torus(0.04, 0.012, 0.41, 0.2, 0.03, C.messing, DRY); } },
    { name: 'schieber', at: [0, DOME.y + 0.06, 1.35], draw: (g) => { g.beam([0, 0, -0.45], [0, 0.05, 0.95], 0.02, C.holzHell, DRY); g.box(0.3, 0.02, 0.34, 0, -0.01, -0.6, C.holzHell, DRY); g.at(0, 0.01, -0.6, 0, () => brot(g)); } },
    ...Array.from({ length: 6 }, (_, i): Part => ({ name: `brot${i}`, at: [1.2 + (i % 2) * 0.32, 0.76, -0.12 + Math.floor(i / 2) * 0.31], draw: brot })),
  ],
  pose: (s) => ({
    glut: { sy: 0.4 + 0.6 * s.glut, show: s.glut > 0.03 && s.tuer > 0.05 },
    tür: { ry: -2.1 * s.tuer },
    schieber: { z: -0.62 * s.schieber, show: s.tuer > 0.9 },
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`brot${i}`, { show: i < s.brote }])),
  }),
  lamps: [lampAt(0, 0.9, 1.3, 3.6, 0.85, C.feuer)],
  smokes: [[0, DOME.y + 1.6, 0.52]],
});

/* ============================================================ Packstation */
export type PackState = { /** ein Fach je Alm, Haus 45 bis 50 */ readonly fach: readonly boolean[]; /** 0 unten, 1 oben: „Es ist etwas da“ */ readonly fahne: number };
/** Fächer sind nach beiden Seiten offen: vorn lädt die Gondel ein, hinten holt das Dorf ab. */
const BOX = { w: 0.62, h: 0.62, d: 0.72, y: 0.42 };
export const FACH = [0, 1, 2, 3, 4, 5].map((i) => [((i % 3) - 1) * 0.66, BOX.y + (i < 3 ? 0.66 : 0)] as const);
const RIBBON = [[WARE.papier, WARE.band], [0x4f8f58, WARE.mehl], [0xc9483f, 0xf0d9a0], [WARE.holz, WARE.band], [0x7a5fa0, WARE.mehl], [0xe7e0d0, WARE.papier]] as const;
const packung = (g: Geo, i: number, k = 1): void => {
  const [c, b] = RIBBON[i % 6]!, w = 0.4 * k, h = (0.26 + (i % 3) * 0.05) * k, d = 0.36 * k;
  g.box(w, h, d, 0, 0, 0, c, { snow: 0.2 });
  g.box(0.055, h + 0.012, d + 0.012, 0, 0, 0, b, DRY); g.box(w + 0.012, h + 0.012, 0.055, 0, 0, 0, b, DRY);
  for (const s of [-1, 1]) g.torus(0.05, 0.017, s * 0.05, h + 0.035, 0, b, { rz: s * 0.5, ry: 0.4, snow: 0, sy: 0.7 });
};
export const packstation: Model<PackState> = model<PackState>({
  name: 'packstation',
  area: { x0: -1.35, x1: 1.75, z0: -0.7, z1: 0.75, top: 2.95 },
  base: (g) => {
    g.box(2.2, 0.5, 0.86, 0, -0.18, 0, C.steinDunkel, { snow: 0.4 });
    for (const x of [-1.02, -0.33, 0.33, 1.02]) g.box(0.07, 1.4, BOX.d, x, BOX.y - 0.1, 0, C.holz, { snow: 0.1 });
    for (const y of [0.34, 1.0, 1.68]) g.box(2.1, 0.07, BOX.d + 0.01, 0, y, 0, C.holzHell, { snow: 0.05 });
    g.at(0, 0, 0, Math.PI / 2, () => gable(g, 1.2, 2.5, 0.42, 1.76, 0, C.schindel, { t: 0.08, snow2: 0.2, snow: 0.1 }));
    snowPad(g, 2.3, 0.3, 0.1, 0, 2.22, 0, { n: 12 });
    // Rollenbahn von der Gondel
    for (const z of [-0.2, 0.2]) g.beam([1.02, 0.78, z], [1.72, 0.95, z], 0.035, C.eisen, DRY);
    g.box(0.07, 1.15, 0.07, 1.62, -0.2, -0.2, C.holzDunkel); g.box(0.07, 1.15, 0.07, 1.62, -0.2, 0.2, C.holzDunkel);
  },
  detail: (g) => {
    for (const s of [0, Math.PI]) g.at(0, 0, 0, s, () => {
      g.at(-1.1, -0.15, 0.43, 0, () => fieldstones(g, 2.2, 0.46, 3 + s));
      FACH.forEach(([x, y], i) => {
        const c = [0x7a2b2b, 0x2f5a46, 0x31506e, 0xb9862f, 0x6b4423, 0x54446e][s ? (i < 3 ? 2 - i : 8 - i) : i]!;
        // Jedes Fach trägt ein kleines Almdach in seiner Farbe
        for (const k of [-1, 1]) g.box(0.36, 0.045, 0.06, x + k * 0.155, y + 0.5, BOX.d / 2 + 0.03, c, { rz: -k * 0.42, snow: 0.3 });
        for (const k of [-1, 1]) g.box(0.05, 0.5, 0.03, x + k * 0.29, y, BOX.d / 2 + 0.015, c, DRY);
        g.ball(0.028, x, y + 0.5, BOX.d / 2 + 0.04, C.messing, DRY, 6);
      });
      g.at(0, 1.76, 0.42, 0, () => planks(g, 2.2, 0.16, -1.1, -0.02, 0, [C.holz, C.holzDunkel], { size: 0.16, d: 0.04 }));
    });
    g.at(0, 0, 0, Math.PI / 2, () => shingles(g, 1.2, 2.5, 0.42, 1.76, 0, [C.schindel, 0x7d6755, 0x5e4c3e]));
    for (let i = 0; i < 6; i++) g.cyl(0.035, 0.035, 0.4, 1.1 + i * 0.105, 0.63 + i * 0.026, 0, 0xb9c2c8, { rx: Math.PI / 2, snow: 0 }, 7);
    icicles(g, [-1.2, 1.74, 0.62], [1.2, 1.74, 0.62], 11, 0.16, 5);
    lantern(g, -1.18, 1.72, 0.5, 0.85);
    // Paketnetz am Haken, Waage, Milchkanne für die Talfahrt
    for (let i = 0; i < 5; i++) { g.beam([-1.12, 1.3 - i * 0.03, -0.3 + i * 0.12], [-1.1, 0.75, -0.3 + i * 0.12], 0.01, 0xd8c69a, DRY); g.beam([-1.11, 1.22 - i * 0.11, -0.3], [-1.11, 1.12 - i * 0.09, 0.18], 0.01, 0xd8c69a, DRY); }
    turned(g, [[0.13, 0], [0.14, 0.28], [0.085, 0.38], [0.085, 0.44], [0.1, 0.46], [0, 0.49]], 1.3, -0.02, 0.46, 0xb9c2c8, { snow: 0.3 }, 10);
  },
  parts: [
    ...FACH.map(([x, y], i): Part => ({ name: `fach${i}`, at: [x, y, 0.06], draw: (g) => packung(g, i) })),
    { name: 'fahne', at: [1.12, 1.2, 0.3], draw: (g) => { g.beam([0, 0, 0], [0, 1.15, 0], 0.025, C.messing, DRY); g.box(0.34, 0.24, 0.02, 0.18, 0.86, 0, WARE.band, DRY); g.box(0.12, 0.1, 0.03, 0.18, 0.93, 0, WARE.mehl, DRY); g.ball(0.045, 0, 1.17, 0, C.messing, DRY, 7); } },
  ],
  pose: (s) => ({ ...Object.fromEntries(FACH.map((_, i) => [`fach${i}`, { show: !!s.fach[i] }])), fahne: { rz: -1.9 * (1 - s.fahne) } }),
  lamps: [lampAt(0, 1.4, 0.9, 3.4, 0.7)],
  signs: [
    { text: 'Packstation · mit Gondelanschluss', w: 2.05, h: 0.2, at: [0, 1.9, 0.68], ry: 0, o: { bg: '#d2a23a', fg: '#2a2118', px: 200, lamp: 1.8 } },
    { text: 'Packstation · bitte nur Eigenes', w: 2.05, h: 0.2, at: [0, 1.9, -0.68], ry: Math.PI, o: { bg: '#d2a23a', fg: '#2a2118', px: 200, lamp: 1.8 } },
  ],
});

/* =========================================================== Schlittenplatz */
/** Hornschlitten von Mesner Xaver. Fährt mit +z voran, `last` Päckchen liegen auf. */
export type SchlittenState = { readonly last: number };
const LOAD = [[-0.2, 0, -0.28, 0], [0.2, 0, -0.26, 3], [0, 0, 0.16, 1], [-0.03, 0.31, -0.2, 2]] as const;
export const hornschlitten: Model<SchlittenState> = model<SchlittenState>({
  name: 'hornschlitten',
  area: { x0: -0.42, x1: 0.42, z0: -0.75, z1: 0.95, top: 1.05 },
  base: (g) => {
    for (const s of [-1, 1]) {
      g.box(0.07, 0.09, 1.25, s * 0.32, 0, -0.1, C.holzHell, { snow: 0.1 });
      const p = [[0.04, 0.5], [0.12, 0.68], [0.36, 0.82], [0.66, 0.8], [0.88, 0.66]];
      for (let i = 1; i < 5; i++) g.beam([s * 0.32, p[i - 1]![0]!, p[i - 1]![1]!], [s * 0.32, p[i]![0]!, p[i]![1]!], 0.042, C.holzHell, DRY);
      for (const z of [-0.55, -0.1, 0.35]) g.box(0.055, 0.22, 0.055, s * 0.32, 0.07, z, C.holzDunkel, DRY);
    }
    for (let i = 0; i < 4; i++) g.box(0.13, 0.04, 1.15, -0.27 + i * 0.18, 0.28, -0.12, i % 2 ? C.holz : C.holzHell, { snow: 0.3 });
  },
  detail: (g) => {
    for (const z of [-0.55, -0.1, 0.35]) g.box(0.76, 0.05, 0.06, 0, 0.24, z, C.holzDunkel, DRY);
    for (const s of [-1, 1]) { g.box(0.075, 0.02, 1.22, s * 0.32, -0.005, -0.1, C.eisen, DRY); g.ball(0.05, s * 0.32, 0.9, 0.64, C.holzDunkel, DRY, 6); g.beam([s * 0.36, 0.33, -0.66], [s * 0.36, 0.62, -0.7], 0.022, C.holz, DRY); }
    g.beam([-0.36, 0.6, -0.7], [0.36, 0.6, -0.7], 0.022, C.holz, DRY);
    g.torus(0.09, 0.025, 0.15, 0.36, 0.44, 0xd8c69a, { rx: 1.4, snow: 0 });
  },
  parts: LOAD.map(([x, y, z, i], k): Part => ({ name: `last${k}`, at: [x, 0.32 + y, z], draw: (g) => packung(g, i, 0.92) })),
  pose: (s) => Object.fromEntries(LOAD.map((_, i) => [`last${i}`, { show: i < s.last }])),
});
/** Rodel zum Ausleihen: `frei` von drei lehnen im Ständer. */
export const schlittenplatz: Model<{ readonly frei: number }> = model<{ readonly frei: number }>({
  name: 'schlittenplatz',
  area: { x0: -0.95, x1: 1.1, z0: -0.35, z1: 0.45, top: 1.75 },
  base: (g) => { for (const x of [-0.75, 0.75]) g.box(0.09, 1.0, 0.09, x, -0.15, -0.15, C.holzDunkel); g.beam([-0.8, 0.78, -0.15], [0.8, 0.78, -0.15], 0.045, C.holz); g.beam([-0.8, 0.22, 0.02], [0.8, 0.22, 0.02], 0.035, C.holz); },
  detail: (g) => { g.box(0.07, 1.75, 0.07, 0.86, -0.1, -0.2, C.holzDunkel); snowPad(g, 1.6, 0.16, 0.08, 0, 0.81, -0.15, { n: 10 }); snowPad(g, 0.4, 0.4, 0.2, -0.7, -0.04, 0.2, { n: 10 }); g.torus(0.1, 0.025, -0.75, 0.62, -0.08, WARE.band, { snow: 0.1 }); },
  parts: [0, 1, 2].map((i): Part => ({
    name: `rodel${i}`, at: [-0.48 + i * 0.46, 0, 0.2],
    draw: (g) => g.at(0, 0, 0, 0, () => {
      const o = { rx: -0.32 };
      for (const s of [-1, 1]) { g.box(0.035, 0.95, 0.05, s * 0.14, 0, 0, C.holzHell, { ...o, snow: 0 }); g.torus(0.075, 0.02, s * 0.14, 0.95, -0.1, C.holzHell, { ry: Math.PI / 2, snow: 0 }); }
      for (let k = 0; k < 3; k++) g.box(0.07, 0.6, 0.02, -0.09 + k * 0.09, 0.16, 0.055, [WARE.band, 0x2f5a46, 0x31506e][i]!, { ...o, snow: 0 });
      for (const y of [0.2, 0.66]) g.box(0.32, 0.04, 0.05, 0, y, 0.09 - y * 0.32, C.holzDunkel, { ...o, snow: 0 });
    }),
  })),
  pose: (s) => Object.fromEntries([0, 1, 2].map((i) => [`rodel${i}`, { show: i < s.frei }])),
  signs: [{ text: 'Schlitten\nParken nur bergauf', w: 0.72, h: 0.3, at: [0.72, 1.42, -0.15], ry: 0, o: { bg: '#7a2b2b', px: 260, lamp: 1.6 } }],
});

/* ========================================================= Sonnenterrasse */
export type TerrasseState = { /** 0 zu, 1 aufgespannt */ readonly schirm: number; /** So tief drückt ihn gerade jemand ein, der darauf steht */ readonly druck?: number };
/** Wo jemand auf dem Sonnenschirm steht, vom Fuß der Terrasse aus: etwas unter der Spitze, das Tuch fällt nach allen Seiten ab */
export const SCHIRM = { x: -0.5, y: 2.21, z: -0.12 } as const;
/** Sitzplätze, Sitzhöhe über dem Fußpunkt; `ry` ist die Blickrichtung. */
export const SITZE = [
  { x: -1.05, z: -0.12, ry: Math.PI / 2, art: 'stuhl' }, { x: 0.05, z: -0.12, ry: -Math.PI / 2, art: 'stuhl' },
  { x: 0.45, z: 0.42, ry: 0.1, art: 'liege' }, { x: 1.0, z: 0.38, ry: -0.08, art: 'liege' },
] as const;
const TW = 2.8, TD = 2.5, TY = 0.2, POLES = [[-1.3, -1.12], [1.3, -1.12], [1.3, 1.12], [-1.3, 1.12]] as const;
const chair = (g: Geo): void => {
  g.box(0.36, 0.04, 0.36, 0, 0.3, 0, C.holzHell, { snow: 0.2 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.04, b < 0 ? 0.72 : 0.3, 0.04, a * 0.15, 0, b * 0.15, C.holzDunkel, DRY);
  // Lehne mit Herz
  g.box(0.36, 0.3, 0.035, 0, 0.44, -0.16, C.holzHell, DRY);
  for (const s of [-1, 1]) g.box(0.05, 0.085, 0.01, s * 0.018, 0.55, -0.137, WARE.band, { rz: s * 0.75, snow: 0 });
  g.ball(0.17, 0, 0.35, 0, 0xf0ebe0, { sy: 0.22, snow: 0 }, 8);
};
const lounger = (g: Geo, c: number): void => {
  for (const s of [-1, 1]) { g.beam([s * 0.24, 0, 0.45], [s * 0.24, 0.82, -0.42], 0.022, C.holzHell, DRY); g.beam([s * 0.22, 0, -0.35], [s * 0.22, 0.46, 0.2], 0.022, C.holzHell, DRY); }
  const p = [[0.8, -0.4], [0.52, -0.22], [0.31, -0.02], [0.25, 0.16], [0.3, 0.24]];
  for (let i = 1; i < 5; i++) for (let k = 0; k < 5; k++) { const [y0, z0] = p[i - 1]!, [y1, z1] = p[i]!; g.box(0.088, 0.012, Math.hypot(y1! - y0!, z1! - z0!) + 0.012, -0.176 + k * 0.088, (y0! + y1!) / 2, (z0! + z1!) / 2, k % 2 ? 0xf3ead6 : c, { rx: Math.atan2(y0! - y1!, z1! - z0!), snow: 0 }); }
};
export const sonnenterrasse: Model<TerrasseState> = model<TerrasseState>({
  name: 'sonnenterrasse',
  area: { x0: -1.47, x1: 1.47, z0: -1.3, z1: 1.52, top: 2.55 },
  base: (g) => {
    g.box(TW, 0.1, TD, 0, TY - 0.1, 0, C.holz, { snow: 0.25 });
    g.box(TW - 0.2, 0.3, TD - 0.2, 0, -0.18, 0, C.steinDunkel, DRY);
    for (const [x, z] of POLES) g.box(0.09, 2.25, 0.09, x, 0, z, C.holzDunkel, { snow: 0.3 });
    // Tisch
    g.cyl(0.36, 0.36, 0.05, -0.5, TY + 0.56, -0.12, C.holzHell, { snow: 0.15 }, 14); g.cyl(0.05, 0.16, 0.56, -0.5, TY, -0.12, C.holzDunkel, DRY, 8);
    for (const z of [0.5, 0.85]) g.beam([1.3, z, -1.12], [1.3, z, 1.12], 0.03, C.holz, { snow: 0.4 });
    for (const x of [-1.3, 0.3]) for (const y of [0.5, 0.85]) g.beam([x, y, 1.12], [x + 1, y, 1.12], 0.03, C.holz, { snow: 0.4 });
  },
  detail: (g) => {
    for (let i = 0; i < 16; i++) g.box(TW / 16 - 0.015, 0.025, TD, (i + 0.5) * (TW / 16) - TW / 2, TY, 0, [C.holzHell, 0x98683a, 0xb07c48][(i * 5) % 3]!, { snow: 0.12 });
    SITZE.forEach((s, i) => g.at(s.x, TY + 0.02, s.z, s.ry, () => (s.art === 'stuhl' ? chair(g) : lounger(g, i % 2 ? 0x31608a : 0xb5342f))));
    // Almdudelei: Krug, zwei Becher, Käsebrett
    g.at(-0.5, TY + 0.61, -0.12, 0, () => {
      turned(g, [[0.05, 0], [0.07, 0.06], [0.05, 0.15], [0.06, 0.18], [0, 0.17]], 0, 0, -0.17, 0x7a8fa8, DRY, 9);
      for (const s of [-1, 1]) g.cyl(0.035, 0.03, 0.07, s * 0.17, 0, -0.05, 0xf0ead8, DRY, 8);
      g.box(0.24, 0.015, 0.15, 0, 0, 0.13, C.holzDunkel, DRY); g.cyl(0.06, 0.06, 0.05, -0.03, 0.015, 0.13, C.kaese, DRY, 9); g.cone(0.022, 0.05, 0.07, 0.015, 0.13, C.kaese, DRY, 4);
    });
    // Karierte Decke über dem Geländer
    for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) g.box(0.1, 0.09, 0.012, -1.12 + i * 0.1, 0.5 + k * 0.09, 1.16, (i + k) % 2 ? WARE.band : 0xf3ead6, DRY);
    // Lichterkette zwischen den Pfosten
    for (let e = 0; e < 4; e++) {
      const [ax, az] = POLES[e]!, [bx, bz] = POLES[(e + 1) % 4]!; let p = [ax, 2.22, az];
      for (let i = 1; i <= 8; i++) { const t = i / 8, q = [ax + (bx - ax) * t, 2.22 - Math.sin(t * Math.PI) * 0.24, az + (bz - az) * t]; g.beam(p, q, 0.009, 0x26332e, DRY); if (i < 8) g.ball(0.05, q[0]!, q[1]! - 0.05, q[2]!, [0xffc45a, 0xffb765, 0xff8a5a][i % 3]!, { glow: 3.4, snow: 0 }, 6); p = q; }
    }
    for (const [x, z] of POLES) snowPad(g, 0.16, 0.16, 0.08, x, 2.24, z, { n: 6 });
    // Schneeleiste, Topf mit Tannengrün, Stufe
    snowPad(g, 1.2, 0.24, 0.12, 0.7, TY + 0.02, -1.08, { n: 12 });
    g.cyl(0.15, 0.11, 0.24, -1.12, TY + 0.02, 0.86, 0x9c5a3a, { snow: 0.3 }, 9);
    for (let i = 0; i < 9; i++) g.cone(0.05, 0.3, -1.12 + Math.cos(i * 2.4) * 0.06, TY + 0.24, 0.86 + Math.sin(i * 2.4) * 0.06, C.tanne, { rz: -Math.cos(i * 2.4) * 0.6, rx: Math.sin(i * 2.4) * 0.6, snow: 0.3 }, 5);
    stone(g, 0.8, 0.14, 0.3, -0.75, -0.02, 1.2, C.steinWarm);
  },
  parts: [
    { name: 'mast', at: [-0.5, TY, -0.12], draw: (g) => { g.cyl(0.026, 0.026, 2.1, 0, 0, 0, C.holzHell, DRY, 7); g.ball(0.045, 0, 2.12, 0, C.messing, DRY, 7); } },
    // Acht Bahnen, zugeklappt schmal und lang
    { name: 'schirm', at: [-0.5, TY + 2.08, -0.12], draw: (g) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2; g.beam([0, 0, 0], [Math.cos(a) * 0.95, -0.42, Math.sin(a) * 0.95], 0.012, C.holzHell, DRY); panel(g, a, b, i % 2 ? 0xf3ead6 : WARE.band); } } },
  ],
  pose: ({ schirm, druck = 0 }) => ({ mast: { sy: 1 - druck / 2.1 }, schirm: { y: -druck, sx: (0.12 + 0.88 * schirm) * (1 + druck * 0.25), sz: (0.12 + 0.88 * schirm) * (1 + druck * 0.25), sy: 1 + 1.5 * (1 - schirm) - druck } }),
  lamps: [lampAt(-0.8, 2.1, 0, 3.2, 0.7), lampAt(0.9, 2.1, 0.2, 3.2, 0.6)],
  signs: [{ text: 'Sonne: heute gratis', w: 1.0, h: 0.22, at: [0.8, 0.68, 1.17], ry: 0, o: { bg: '#e9b83a', fg: '#4a2f20', px: 220, lamp: 1.6 } }],
});
function panel(g: Geo, a: number, b: number, c: number): void {
  const m = (a + b) / 2, w = 2 * 0.95 * Math.sin((b - a) / 2), r = 0.95 * Math.cos((b - a) / 2);
  // Keil aus zwei schmalen Kegelseiten: außen Stoffbahn, innen dieselbe von unten
  g.at(0, 0, 0, -m + Math.PI / 2, () => triangle(g, w / 2, r, c));
}
function triangle(g: Geo, w: number, r: number, c: number): void {
  tris(g, [[0, 0.02, 0], [-w, -0.4, r], [w, -0.4, r]], c);
  tris(g, [[0, 0, 0], [w, -0.42, r], [-w, -0.42, r]], c);
  tris(g, [[-w, -0.4, r], [-w, -0.5, r + 0.005], [w, -0.5, r + 0.005]], c);
  tris(g, [[-w, -0.4, r], [w, -0.5, r + 0.005], [w, -0.4, r]], c);
}
