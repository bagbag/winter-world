/** Kleines an den Aschewegen: Laternen, Warmleitung, Wegweiser, Schlacke und was am getauten Boden wächst. */
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { C, DRY, pleats, spin, straw } from '../grosser-ofen/kit.ts';
import { GABELN, LEITUNG, ROHR_Y, TASSE, TOPF } from './lage.ts';

const still = { parts: [], pose: () => ({}), windows: [], smokes: [] } as const;

/** Fingerhut an einem gebogenen Nagel */
export const laterne: Model = {
  ...still, name: 'Laterne am Ascheweg', area: { x0: -0.3, x1: 0.8, z0: -0.3, z1: 0.3, top: 2.9 },
  base: (g) => {
    g.cyl(0.17, 0.26, 0.34, 0, -0.12, 0, C.ziegel, { snow: 0.2 }, 9);
    g.beam([0, 0.1, 0], [0, 2.55, 0], 0.055, C.eisen, DRY).beam([0, 2.55, 0], [0.62, 2.72, 0], 0.045, C.eisen, DRY);
    spin(g, [[0.25, 2.1], [0.2, 2.48], [0.1, 2.58], [0, 2.6]], C.stahl, { at: [0.6, 0, 0], seg: 12, snow: 0.4 });
    g.ball(0.13, 0.6, 2.13, 0, 0xffd89a, { snow: 0, glow: 2.4 }, 8);
  },
  detail: (g) => {
    g.cyl(0.1, 0.1, 0.05, 0, -0.02 + 0.2, 0, C.stahl, DRY, 7);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.ball(0.022, 0.6 + Math.sin(a) * 0.222, 2.34, Math.cos(a) * 0.222, 0x7d868c, DRY, 4); }
  },
  lamps: [{ x: 0.6, y: 2.1, z: 0, r: 6, color: C.warm, power: 0.7 }], signs: [],
};

/** Warmleitung in Tischkoordinaten auf der Höhe `y` des Bodens. */
const run = (y: number): readonly (readonly V3[])[] => {
  const [a, b, c] = LEITUNG as readonly [readonly [number, number], readonly [number, number], readonly [number, number]], Y = y + ROHR_Y;
  return [
    [[a[0], y - 0.2, a[1]], [a[0], Y, a[1]], [b[0], Y, b[1]], [c[0], Y, c[1]], [c[0], y + 0.12, c[1]], [c[0] - 1.6, y + 0.12, c[1]]],
    // Abzweige in die beiden Häuser: neben dem Fenster vorbei und bis knapp hinter die Wand, von außen endet nichts im Freien.
    [[b[0], Y - 0.9, b[1]], [TASSE.x - 1.5, Y - 0.9, TASSE.z - 0.75]], [[a[0], Y - 0.9, TOPF.z - 0.75], [TOPF.x - 1.25, Y - 0.9, TOPF.z - 0.75]],
  ];
};
export function leitung(g: Geo, y: number): void {
  const [main, ...taps] = run(y);
  straw(g, main!, { r: 0.33, bend: 1.1 });
  for (const t of taps) { straw(g, t, { r: 0.22, a: 0xc98a2e }); const [x, , z] = t[0]!; g.cyl(0.2, 0.2, 1, x, y + ROHR_Y - 1.02, z, C.messing, DRY, 9).ball(0.27, x, y + ROHR_Y - 0.9, z, C.messing, DRY, 9); }
  // Muffe, wo sie unter dem Gleis hervorkommt
  const [px, pz] = LEITUNG[0]!;
  spin(g, [[0.75, -0.2], [0.75, 0.3], [0.5, 0.52], [0.3, 0.52]], C.ziegel, { at: [px, y, pz], seg: 14, snow: 0.2 });
  for (const f of GABELN) g.at(f.x, y, f.z, f.ry, () => {
    g.beam([0, -0.2, 0], [0, ROHR_Y - 0.75, 0], 0.13, C.holz, DRY);
    for (const s of [-1, 1]) g.beam([0, ROHR_Y - 0.8, 0], [0, ROHR_Y + 0.12, s * 0.42], 0.09, C.holz, { snow: 0.2 });
  });
}
export function leitungNah(g: Geo, y: number): void {
  pleats(g, run(y)[0]!.slice(0, 6), 0.33, 1.1);
  // Ein Tropfeimer an der Ecke: Irgendwo leckt jede Heizung.
  const [x, z] = LEITUNG[1]!;
  g.cyl(0.24, 0.18, 0.36, x + 0.35, y, z + 0.85, C.emailBlau, DRY, 11).cyl(0.21, 0.21, 0.02, x + 0.35, y + 0.29, z + 0.85, 0xa9cbd4, DRY, 11);
}

export const wegweiser: Model = {
  ...still, name: 'Wegweiser', area: { x0: -0.2, x1: 0.2, z0: -0.2, z1: 0.2, top: 2.7 },
  base: (g) => {
    g.cyl(0.07, 0.1, 2.7, 0, -0.15, 0, C.holzDunkel, DRY, 7);
    for (const [y, s] of [[2.05, -1], [1.62, 1], [1.19, 1]] as const) g.box(1.75, 0.34, 0.07, s * 0.6, y, 0.06, C.balken, { snow: 0.4 });
  },
  detail: (g) => { g.ball(0.13, 0, 2.62, 0, C.messing, { snow: 0.6 }, 7); },
  lamps: [],
  signs: ([['Frühling', -1, 2.22], ['Eierkarton', 1, 1.79], ['Halt und Ofen', 1, 1.36]] as const).map(([text, s, y]) => ({ text, w: 1.6, h: 0.28, o: { bg: '#4a3224', fg: '#f6efdf', px: 120 }, at: [s * 0.6, y, 0.11] as const, ry: 0 })),
};
/** Asche gegen Glätte, die es hier nie gibt */
export const streukiste: Model = {
  ...still, name: 'Streukiste', area: { x0: -0.7, x1: 0.7, z0: -0.4, z1: 0.4, top: 0.9 },
  base: (g) => { g.box(1.4, 0.62, 0.8, 0, -0.05, 0, 0xc99a3c, { snow: 0, stuff: 'bretter' }).box(1.5, 0.08, 0.95, 0, 0.6, 0.02, 0xb3842c, { rx: 0.16, snow: 0.7 }); },
  detail: (g) => { g.beam([0.95, 0, 0.2], [0.82, 1.35, -0.15], 0.03, C.holz, DRY).box(0.34, 0.4, 0.04, 0.97, -0.05, 0.22, C.stahl, { rx: -0.25, snow: 0 }).ball(0.3, -1.05, 0, 0.25, C.asche, { sy: 0.45, snow: 0 }, 8); },
  lamps: [], signs: [{ text: 'Asche gegen Glätte', w: 1.2, h: 0.24, o: { bg: '#f1e6cc', fg: '#3a2a1c', px: 100 }, at: [0, 0.3, 0.41], ry: 0 }],
};

/** Schlackebrocken: grob, dunkel, halb im Boden */
export function brocken(g: Geo, x: number, y: number, z: number, r: number, ry: number): void {
  const tone = [0x4a423f, 0x5a4b45, 0x3d3736][Math.floor(ry * 7) % 3]!, lean = Math.sin(ry * 3) * 0.3;
  // Wenige Seiten mit harter Kante: gebrochen, nicht rundgeschliffen
  g.cyl(r * 0.55, r * 1.05, r * 0.95, x, y - r * 0.25, z, tone, { ry, rx: lean, rz: lean * 0.7, sx: 1.2, snow: 0.1, stuff: 'stein' }, r > 0.4 ? 6 : 5);
  if (r > 0.7) g.cyl(r * 0.3, r * 0.6, r * 0.7, x + Math.cos(ry) * r * 1.1, y - r * 0.2, z + Math.sin(ry) * r * 1.1, tone, { ry: ry * 2, rz: -lean, snow: 0.1, stuff: 'stein' }, 5);
}
const BLUME = [0x8a63bd, 0xf4effa, 0xf2c53d] as const;
/** Ein Büschel Frühling am Ofen */
export function bueschel(g: Geo, x: number, y: number, z: number, kind: number, rng: () => number): void {
  for (let i = 0; i < 3; i++) g.cone(0.05, 0.22 + rng() * 0.12, x + (rng() - 0.5) * 0.5, y - 0.02, z + (rng() - 0.5) * 0.5, 0x6f9440, { snow: 0, rz: (rng() - 0.5) * 0.5 }, 3);
  for (let i = 0; i < 5; i++) g.cyl(0.11, 0.03, 0.24, x + (rng() - 0.5) * 0.8, y + (kind % 3) * 0.004, z + (rng() - 0.5) * 0.8, BLUME[kind % 3]!, DRY, 4);
}
