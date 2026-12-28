/** Halt Glutwinkel: zwei Steige aus Ofensteinen, ein Topf zum Unterstellen, eine Bank. */
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { grid, steps } from '../../flaechen.ts';
import { C, DRY, loop, pipe, plate, circle, put, sparrow } from '../grosser-ofen/kit.ts';
import { RAMPE, STEIG_Y, type Steig } from './lage.ts';

const still = { parts: [], pose: () => ({}), windows: [], smokes: [] } as const;
const STEIN = 0xb9a48a, KANTE = 0xe7dcc4;

/** Steig in Tischkoordinaten, `y` ist der Boden darunter */
export function steig(g: Geo, s: Steig, y: number): void {
  const a = s.ramp === 'x1', x0 = a ? s.x0 : s.x0 + RAMPE, x1 = a ? s.x1 - RAMPE : s.x1, d = s.z1 - s.z0, z = (s.z0 + s.z1) / 2, tip = a ? s.x1 : s.x0, top = a ? x1 : x0;
  g.box(x1 - x0, STEIG_Y + 0.2, d, (x0 + x1) / 2, y - 0.2, z, STEIN, { stuff: 'quader', snow: 0.12 });
  g.box(x1 - x0, 0.03, 0.26, (x0 + x1) / 2, y + STEIG_Y, s.z1 - 0.13, KANTE, { snow: 0.05 });
  // Rampe: Lauffläche und zwei Wangen
  const at = (u: number, v: number) => [top + (tip - top) * u, y + (STEIG_Y + 0.02) * (1 - u) + 0.01, v] as const;
  grid(g, [0, 1], [s.z0, s.z1], at, STEIN, { snow: 0.12, flip: a, stuff: 'stein' });
  for (const [v, f] of [[s.z0, !a], [s.z1, a]] as const) grid(g, [0, 1], [0, 1], (u, k) => [top + (tip - top) * u, y - 0.15 + k * (0.15 + STEIG_Y * (1 - u) + 0.01), v], STEIN, { snow: 0, flip: !f });
}

/* ----------------------------------------------------------- Wartetopf */
const L = 1.7, VORN = 1.42, HINTEN = 1.02, KRAGEN = 0.36;
/** Liegender Blumentopf, Öffnung zum Gleis. Wer wartet, sitzt warm. */
export const wartetopf: Model = {
  ...still, name: 'Wartetopf', area: { x0: -1.6, x1: 1.6, z0: -0.9, z1: 0.9, top: 3.3 },
  base: (g) => {
    const wall = (r: (z: number) => number, z0: number, z1: number, color: number, flip: boolean, snow: number) => grid(g, steps(22, 0, TAU), [z0, z1], (a, z) => [Math.sin(a) * r(z), VORN + 0.12 + Math.cos(a) * r(z), z], color, { closed: true, flip, snow });
    const cone = (z: number): number => HINTEN + ((VORN - HINTEN) * (z + L / 2)) / L;
    wall(cone, -L / 2, L / 2 - KRAGEN, C.ton, true, 0.7);
    wall(() => VORN + 0.12, L / 2 - KRAGEN, L / 2, C.tonHell, true, 0.7);
    wall((z) => cone(z) - 0.1, -L / 2 + 0.05, L / 2, 0xd9a27e, false, 0);
    // Stirnring vorn, Boden hinten
    for (const [r0, r1, z, tone, f] of [[VORN - 0.1, VORN + 0.12, L / 2, C.tonHell, false], [VORN - 0.1, VORN + 0.12, L / 2 - KRAGEN, C.tonHell, true], [0, HINTEN, -L / 2, C.ton, true], [0.14, HINTEN - 0.08, -L / 2 + 0.06, 0xd9a27e, false]] as const)
      grid(g, steps(22, 0, TAU), [r0, r1], (a, r) => [Math.sin(a) * r, VORN + 0.12 + Math.cos(a) * r, z], tone, { flip: !f, snow: 0 });
    // Keile, damit er nicht wegrollt, und die Bank im Bauch
    for (const s of [-1, 1]) g.box(0.5, 0.42, 1.3, s * 0.98, 0, 0, C.holzDunkel, { rz: s * 0.5, snow: 0.2 });
    g.box(1.9, 0.1, 0.55, 0, 0.62, -0.32, C.holz, DRY).box(1.5, 0.3, 0.08, 0, 0.33, -0.12, C.holzDunkel, DRY);
    g.box(1.24, 0.1, 1.5, 0, 0.28, 0.05, C.holzDunkel, DRY);
    g.ball(0.11, 0, 2.5, 0.1, 0xffd89a, { snow: 0, glow: 2 }, 8);
  },
  detail: (g) => {
    g.beam([0, 2.75, 0.1], [0, 2.58, 0.1], 0.015, C.eisen, DRY);
    // Sitzkissen und vergessener Handschuh
    g.box(0.52, 0.08, 0.46, -0.5, 0.72, -0.3, 0x3f7f7b, DRY).box(0.52, 0.08, 0.46, 0.5, 0.72, -0.3, 0xd9a23f, DRY);
    g.box(0.16, 0.05, 0.24, 0.02, 0.72, -0.2, 0x5877a8, { ry: 0.4, snow: 0 });
    sparrow(g, 0.45, 2.86, 0.4, 0.3);
  },
  lamps: [{ x: 0, y: 2.4, z: 1.2, r: 6, color: C.warm, power: 0.65 }],
  signs: [{ text: 'Wartetopf', w: 1.7, h: 0.3, o: { bg: '#f1e6cc', fg: '#5a3320', px: 120 }, at: [0, 3.02, L / 2 + 0.03], ry: 0 }],
};

/* ---------------------------------------------------- Bank und Schild */
export const bank: Model = {
  ...still, name: 'Bank am Halt', area: { x0: -1.4, x1: 1.4, z0: -0.4, z1: 0.4, top: 2.5 },
  base: (g) => {
    for (const s of [-1, 1]) g.cyl(0.055, 0.07, 2.35, s * 1.3, 0, -0.3, C.eisen, DRY, 7).ball(0.1, s * 1.3, 2.4, -0.3, C.messing, { snow: 0.5 }, 7);
    g.box(2.7, 0.62, 0.07, 0, 1.62, -0.3, 0x2f5876, { snow: 0.3 });
    g.box(2.2, 0.09, 0.46, 0, 0.44, 0, C.holz, { snow: 0.1 });
    for (const s of [-0.8, 0.8]) g.box(0.24, 0.44, 0.4, s, 0, 0, C.ziegel, { snow: 0, stuff: 'mauer' });
  },
  detail: (g) => {
    // Koffer mit Wolldecke: Jemand hat für den Norden gepackt. Östlich der Bank warten Reisende, dort bleibt es frei.
    g.at(-2, 0, 0, 0.2, () => { g.box(0.72, 0.46, 0.28, 0, 0, 0, 0x7b4c30, DRY).box(0.1, 0.48, 0.3, -0.2, 0, 0, C.messing, DRY).box(0.1, 0.48, 0.3, 0.2, 0, 0, C.messing, DRY); loop(g, 0.1, 0.02, 0, 0.5, 0, C.eisen); pipe(g, [[-0.365, 0.58, 0], [0.365, 0.58, 0]], 0.13, 0xc9b98e, { seg: 8, caps: true, snow: 0 }); });
    put(g, plate(circle(0.2, 0, 0, 12), 0.04), 1.0, 1.05, -0.28, C.creme, DRY);
    g.beam([1.0, 1.25, -0.27], [1.0, 1.62, -0.27], 0.015, C.eisen, DRY);
  },
  lamps: [{ x: 0, y: 2.2, z: 0.6, r: 6, color: C.warm, power: 0.65 }],
  signs: [{ text: 'Glutwinkel', w: 2.5, h: 0.5, o: { bg: '#2f5876', fg: '#f6efdf', px: 140 }, at: [0, 1.93, -0.25], ry: 0 }],
};
