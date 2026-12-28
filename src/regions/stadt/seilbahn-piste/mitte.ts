import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, gable, iceLantern, lampAt, lantern, model, planks, shingles, snowPad, stone } from '../bergdorf/kit.ts';
import { B, gelaender } from './kit.ts';

/** Bahnsteig zwischen den Seilen, so hoch wie der Boden der Gondeln. Kein Dach: Von vorn soll das Dorf zu sehen sein. */
const HOCH = 1.42;
/** Untere Strecke von vorn, obere nach hinten rechts */
const VORN = -0.186, OBEN = Math.atan2(-0.625, 0.781);
/** Treppe vom Dorfplatz herauf: Fuß bei (62,2 / −17,85), dort steigen die Leute aus. */
const STUFEN = 7, LAUF = 1.42;
const KNIRPS = { x: -3.2, z: 0.35 } as const;

function base(g: Geo): void {
  g.at(0, 0, 0, VORN, () => {
    g.box(1.0, 0.12, 2.0, -0.1, HOCH - 0.12, 0.72, B.bohleDunkel, { snow: 0.35 });
    for (const z of [-0.05, 0.75, 1.55]) for (const s of [-1, 1]) g.box(0.12, HOCH + 0.7, 0.12, -0.1 + s * 0.4, -0.8, z, C.holzDunkel, DRY);
    g.beam([-0.5, 0.05, 1.6], [0.3, HOCH - 0.15, 1.6], 0.045, C.holzDunkel, DRY).beam([0.3, 0.05, 1.6], [-0.5, HOCH - 0.15, 1.6], 0.045, C.holzDunkel, DRY);
    gelaender(g, -0.56, 1.7, 0.36, 1.7, HOCH, 0.55);
  });
  g.at(-0.1, 0, -0.1, OBEN, () => {
    for (let i = 0; i < STUFEN; i++) g.box(0.8, 0.07, 0.24, 0, HOCH - ((i + 1) * HOCH) / (STUFEN + 1) - 0.05, -0.32 - (i / STUFEN) * LAUF, B.bohle, { snow: 0.5 });
    for (const s of [-1, 1]) g.beam([s * 0.42, HOCH - 0.12, -0.2], [s * 0.42, 0.02, -0.3 - LAUF], 0.06, C.holzDunkel, DRY).beam([s * 0.42, HOCH + 0.12, -0.65], [s * 0.42, 0.62, -0.3 - LAUF], 0.035, C.holzDunkel, DRY).box(0.07, 0.68, 0.07, s * 0.42, 0, -0.3 - LAUF, C.holzDunkel, DRY);
  });
  // Bahnwärterhäuschen, kaum größer als der Bahnwärter
  g.at(KNIRPS.x, 0, KNIRPS.z, 0, () => {
    g.box(1.12, 0.9, 1.2, 0, -0.72, 0, C.stein);
    g.box(1.06, 1.35, 1.06, 0, 0.18, 0, B.rot, DRY);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.1, 1.4, 0.1, a * 0.52, 0.18, b * 0.52, B.creme, DRY);
    for (let k = 0; k < 3; k++) g.box(1.0 * (1 - (k + 0.4) / 3), 0.2, 0.06, 0, 1.55 + k * 0.2, 0.5, B.rot, DRY);
    gable(g, 1.36, 1.6, 0.68, 1.44, 0, C.schindel, { t: 0.08, snow2: 0.2, snow: 0.2 });
    g.box(0.16, 0.6, 0.16, 0.3, 1.8, -0.35, C.stein);
  });
  // Flügelsignal
  g.cyl(0.035, 0.05, 2.9, -2.7, -0.3, 1.3, B.creme, DRY, 7);
}
function detail(g: Geo): void {
  g.at(0, 0, 0, VORN, () => {
    for (let i = 0; i < 9; i++) g.box(0.98, 0.02, 0.2, -0.1, HOCH - 0.006, -0.17 + i * 0.22, i % 3 ? B.bohle : 0x7a5638, { snow: 0.3 });
    gelaender(g, -0.56, 1.7, 0.36, 1.7, HOCH, 0.55, true);
    lantern(g, -0.3, 3.0, 1.98, 0.9);
    g.beam([0, 3.02, 1.98], [-0.32, 3.02, 1.98], 0.022, C.eisen, DRY);
    // Gelbe Kante: bis hierher und nicht weiter
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.box(0.08, 0.012, 0.16, -0.1 + s * 0.44, HOCH + 0.014, -0.1 + i * 0.3, C.kaese, { snow: 0.2 });
    // Kiste mit Sand und die Schneeschaufel
    g.box(0.3, 0.26, 0.26, 0.18, HOCH + 0.01, 1.48, B.gruen, { snow: 0.8 });
    g.beam([-0.42, HOCH, 1.4], [-0.46, HOCH + 0.8, 1.62], 0.016, C.holzHell, DRY).box(0.22, 0.24, 0.02, -0.42, HOCH, 1.4, B.stahl, { rx: 0.2, snow: 0 });
  });
  g.at(KNIRPS.x, 0, KNIRPS.z, 0, () => {
    shingles(g, 1.36, 1.6, 0.68, 1.44, 0, [C.schindel, 0x7d6755, 0x5e4c3e]);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) for (const s of [0, 1]) g.at(0, 0, 0, s * (Math.PI / 2), () => stone(g, 0.26, 0.18, 0.05, -0.42 + i * 0.29, -0.06 - r * 0.2, 0.6, [0x8a8279, 0x9a9083, 0x6f6962][(i + r) % 3]!));
    for (let k = 1; k < 6; k++) for (const s of [0, 1]) g.at(0, 0, 0, s * (Math.PI / 2), () => g.box(0.96, 0.02, 0.02, 0, 0.18 + k * 0.22, 0.53, 0x8a2822, DRY));
    // Tür zum Bahnsteig mit Herz, Bank, Fahne
    planks(g, 0.5, 1.12, 0.02, 0.19, 0.54, [0x3f7059, B.gruen], { upright: true, size: 0.125, d: 0.04, snow: 0 });
    for (const s of [-1, 1]) g.ball(0.05, 0.27 + s * 0.035, 1.05, 0.57, C.warm, { glow: 1.6, snow: 0, sz: 0.3 }, 6);
    g.box(0.075, 0.075, 0.02, 0.27, 0.97, 0.575, C.warm, { glow: 1.6, snow: 0, rz: Math.PI / 4 });
    g.box(0.44, 0.4, 0.03, -0.25, 0.8, 0.54, B.creme, DRY).box(0.36, 0.32, 0.03, -0.25, 0.84, 0.552, C.warm, { glow: 1.7, snow: 0 }).box(0.03, 0.33, 0.03, -0.25, 0.835, 0.565, B.creme, DRY);
    g.box(0.5, 0.1, 0.12, -0.25, 0.68, 0.6, C.holzDunkel).ball(0.07, -0.38, 0.8, 0.6, 0xc8302a, DRY, 6).ball(0.07, -0.24, 0.81, 0.6, 0xc8302a, DRY, 6).ball(0.07, -0.11, 0.8, 0.6, 0xf4efe4, DRY, 6);
    snowPad(g, 0.24, 0.24, 0.09, 0.3, 2.4, -0.35, { n: 8 });
    // Streckenglocke
    g.beam([0.5, 1.4, 0.52], [0.5, 1.4, 0.8], 0.02, C.eisen, DRY).cone(0.1, 0.14, 0.5, 1.23, 0.76, C.messing, DRY, 9);
  });
  g.ball(0.05, -2.7, 2.63, 1.3, C.messing, DRY, 7);
  iceLantern(g, 0.62, 0, -1.72);
  iceLantern(g, 1.62, 0, -1.0);
}

/** `frei`: Eine Gondel ist da, der Flügel hebt sich. */
type MitteState = { readonly frei: number };
export const mittelstation: Model<MitteState> = model<MitteState>({
  name: 'mittelstation',
  area: { x0: -3.75, x1: 1.7, z0: -1.95, z1: 2, top: 2.7 },
  base, detail,
  parts: [{ name: 'flügel', at: [-2.7, 2.35, 1.37], draw: (g) => { g.box(0.72, 0.15, 0.03, -0.38, -0.075, 0, B.rot, DRY).box(0.1, 0.16, 0.034, -0.6, -0.08, 0, B.creme, DRY).cyl(0.05, 0.05, 0.06, 0, -0.03, 0, C.eisen, { rx: Math.PI / 2, snow: 0 }, 7).cyl(0.07, 0.07, 0.03, 0.16, -0.015, 0, C.warm, { rx: Math.PI / 2, snow: 0, glow: 2.8 }, 8); } }],
  pose: ({ frei }) => ({ flügel: { rz: -0.75 * frei } }),
  lamps: [lampAt(-0.3, 2.6, 0.5, 4.4, 0.6), lampAt(-2.9, 1.2, 1.3, 2.2, 0.55)],
  signs: [
    { text: 'Bergdorf\n11 ü. T.', w: 0.72, h: 0.32, at: [-0.68, HOCH + 0.3, 1.76], ry: VORN, o: { bg: '#8f2a26', fg: '#f6e7bd', px: 220 } },
    { text: 'ü. T. = über Tisch', w: 0.62, h: 0.12, at: [-0.68, HOCH + 0.02, 1.77], ry: VORN, o: { bg: '#f1e6cd', fg: '#2a2118', px: 260, border: '' } },
  ],
});
