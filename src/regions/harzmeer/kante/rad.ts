/** Der Abfluss des Stadtsees: Hahn, Wasserfall und das Rad, das die Lichter der Kante speist. */
import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { HUE, WARM, hoop, line, sheet, turn } from '../kit.ts';
import { FACE, POUR_X, RAIL, WHEEL, WHEEL_R } from './masse.ts';

const X0 = 74.25, X1 = 82.25, BACK = 73, MID = (X0 + X1) / 2, WASSER = 0x7fc4dc, HELL = 0xdff3fa;
export const kammerPlan: InteriorPlan = {
  at: [0, 0, 0], q: -1, box: { x0: X0, x1: X1, y0: -7, y1: RAIL.y1, z0: BACK, z1: FACE + 0.4 },
  lights: [{ kind: 'fenster', at: [MID, -3.8, FACE + 0.4], size: [7.6, 3.6], ry: Math.PI, power: 0.8 }, { kind: 'lampe', at: [81, -2.6, 74.9], power: 1, color: WARM }, { kind: 'lampe', at: [75.2, -2.5, 74.9], power: 0.8, color: WARM }],
};
export const kammer: Draw = (g) => {
  const h = RAIL.y1 + 7.19, d = FACE - BACK, z = (FACE + BACK) / 2;
  g.box(X1 - X0, h, 0.1, MID, -7.2, BACK, 0x8fb0ad, { stuff: 'bretter' });
  for (const x of [X0, X1]) g.box(0.1, h, d, x, -7.2, z, 0xa9855a, { stuff: 'bretter' });
  g.box(X1 - X0, 0.1, d - 0.01, MID, RAIL.y1 - 0.05, z - 0.005, 0xb48f60, { stuff: 'bretter' });
  // Rinne unter dem Rad
  g.box(X1 - X0, 0.3, d - 0.01, MID, -6.05, z - 0.005, 0x9cc9d8);
  // Lagerbock, daneben der Dynamo vom Fahrrad mit seiner Leitung zur Lampe
  for (const s of [-1, 1]) g.beam([WHEEL[0] + s, -5.8, WHEEL[2] - 0.75], [WHEEL[0], WHEEL[1], WHEEL[2] - 0.75], 0.13, HUE.woodDark, { stuff: 'holz' });
  turn(g, [[0.12, 0], [0.34, 0.12], [0.36, 0.85], [0.3, 1], [0.12, 1.05], [0.12, 1.25], [0.2, 1.27], [0.2, 1.5], [0, 1.5]], 81, -5.75, 74.7, HUE.steel, { seg: 14, stuff: 'metall' });
  g.ball(0.17, 81, -2.6, 74.9, WARM, { glow: 2.4, stuff: 'birne' }, 9);
  g.ball(0.14, 75.2, -2.5, 74.9, WARM, { glow: 2.2, stuff: 'birne' }, 9);
  line(g, [[81, -4.2, 74.6], [81.6, -3.6, 74.4], [81.5, -2.2, 74.5], [81, -2.35, 74.9]], 0.03, HUE.ink);
};
/** Rad mit Eisstielen als Schaufeln, Achse entlang z */
export const rad: Draw = (g) => {
  const R = WHEEL_R;
  for (const s of [-1, 1]) hoop(g, R * 0.78, 0.07, 0, 0, s * 0.24, HUE.band, { rx: Math.PI / 2, seg: 24 });
  g.beam([0, 0, -0.38], [0, 0, 0.38], 0.24, HUE.brass, { stuff: 'metall' }).beam([0, 0, -0.95], [0, 0, 0.5], 0.07, HUE.iron);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    g.beam([c * 0.2, s * 0.2, 0], [c * R * 0.85, s * R * 0.85, 0], 0.055, i % 2 ? HUE.cream : HUE.wood);
    g.box(0.34, 0.09, 0.6, c * R * 0.92, s * R * 0.92 - 0.045, 0, HUE.wood, { rz: a });
  }
};
const TAP: V3 = [POUR_X, -2.28, 76.1];
/** Messinghahn vor der Wand, sein Rohr kommt vom See herab. */
export const hahn: Draw = (g) => {
  const [x, y, z] = TAP, M = { stuff: 'metall', snow: 0.35 } as const, DUNKEL = 0xb98a35;
  g.cyl(0.3, 0.3, 2.2, x - 0.9, y + 0.1, z, HUE.brass, M, 12);
  for (const q of [0.12, 1.25]) g.cyl(0.4, 0.4, 0.24, x - 0.9, y + q, z, DUNKEL, M, 8);
  g.beam([x - 1.05, y + 0.42, z], [x + 0.02, y + 0.42, z], 0.27, HUE.brass, M);
  g.ball(0.33, x, y + 0.36, z, HUE.brass, M, 12);
  g.cyl(0.24, 0.29, 0.5, x, y - 0.18, z, HUE.brass, M, 12);
  // Gefrorene Vorhänge links und rechts des Strahls
  const rng = makeRng(611);
  for (const [from, to, n] of [[74.6, 76.3, 8], [79.6, 82, 10]] as const) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, l = (0.7 + 1.5 * (from < 77 ? u : 1 - u)) * rng.range(0.7, 1.15);
    g.cone(0.15, l, from + u * (to - from), RAIL.y1 - 0.15 - l - (i % 2) * 0.006, 76.12 + rng() * 0.12, i % 3 ? 0xc4e4f1 : 0xe2f3f9, { rx: Math.PI, snow: 0 }, 5);
  }
};
/** Drehkreuz am Hahn, Achse entlang z. `KREUZ` ist sein Platz. */
export const KREUZ: V3 = [TAP[0] - 0.42, TAP[1] + 0.45, TAP[2] + 0.57];
export const kreuz: Draw = (g) => {
  g.beam([0, 0, -0.42], [0, 0, 0], 0.09, 0xb98a35, { stuff: 'metall', snow: 0.35 });
  for (const r of [0.4, 0.4 + Math.PI / 2]) g.beam([-Math.cos(r) * 0.42, -Math.sin(r) * 0.42, 0], [Math.cos(r) * 0.42, Math.sin(r) * 0.42, 0], 0.085, HUE.band, { snow: 0.2 });
};
const LIP_Y = TAP[1] - 0.16, FALL = LIP_Y - (WHEEL[1] + 0.3), RÜCK = TAP[2] - WHEEL[2] - 0.1;
/** Mündung des Hahns */
export const GUSS: V3 = [POUR_X, LIP_Y, TAP[2]];
const röhre = (g: Geo, key: string, dick: number): void => sheet(g, `rad/${key}`, 10, 8, (u, v) => {
  const a = u * Math.PI * 2, r = dick * (1 - 0.35 * v) + 0.02 * Math.sin(a * 3 + v * 9);
  return [Math.sin(a) * r, -v * FALL, -v * v * RÜCK + Math.cos(a) * r];
}, WASSER, { snow: 0, flip: true, tint: (u, v) => 1 + 0.35 * Math.sin(u * 12.6 + v * 3) });
/** Was dazukommt, wenn jemand den Hahn aufdreht. Bezug ist die Mündung, in Ruhe steckt er schmal im Strahl. */
export const guss: Draw = (g) => röhre(g, 'guss', 0.2);
/** Strahl vom Hahn aufs Rad, dahinter der Schwall unter dem Steg ins Meer */
export const strahl: Draw = (g) => {
  g.at(...GUSS, 0, () => röhre(g, 'strahl', 0.21));
  sheet(g, 'rad/schwall', 10, 8, (u, v) => {
    const w = 0.9 + v * 1.2, x = (u - 0.5) * 2 * w;
    return [WHEEL[0] - 0.5 + x, -5.68 - 0.33 * v ** 1.4 + 0.035 * Math.sin(u * 19 + v * 8), 75.4 + v * 4.1 - 0.9 * v * (2 * u - 1) ** 2];
  }, WASSER, { flip: true, snow: 0, tint: (u, v) => 0.95 + 0.4 * Math.max(0, Math.sin(u * 22 + v * 5)) });
};
/** Schaumkrone, die am Strahl hinabläuft */
export const tropfen: Draw = (g) => g.ball(0.05, 0, 0, 0, HELL, { sy: 4.5, snow: 0 }, 6);
/** Lage auf dem Strahl, t 0 oben … 1 am Rad */
export const amStrahl = (t: number, seite: number): V3 => [POUR_X + seite, LIP_Y - t * FALL, TAP[2] - t * t * RÜCK + 0.2 * (1 - 0.35 * t)];
