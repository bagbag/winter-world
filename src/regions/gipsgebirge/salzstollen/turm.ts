import type { Geo } from '../../../view/geo.ts';
import { TAU, clamp } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, dot, hoop, jit, lamp, patch, ring, slab, turn, windowAt, wire, type Model, type P2 } from './kit.ts';

/*
 * Förderturm: Salzstreuer auf sechs Beinen, oben das Seilrad. Eine Gabel stützt es zur Fördermaschine ab, einer Pfeffermühle.
 * Der Schacht sitzt unter dem linken Trum des Seils (x = −R), deshalb hängt der Korb genau senkrecht.
 */
const FOOT = 3.3, NECK = 9.7, WY = 13.7, R = 1.45, MX = 8.4, LIFT = 3.1, FORK = 2.7;
const body = (y: number): number => 2.45 - 0.62 * clamp((y - FOOT) / (NECK - FOOT)) ** 1.3;
const spin = (x: number, y: number, a: number): P2 => [x + Math.cos(a) * y, Math.sin(a) * y];

export type TurmState = {
  /** Korb: 0 im Schacht, 1 oben an der Hängebank */
  readonly lift: number;
  /** Salz im Streuer, 0…1 */
  readonly fill: number;
};

const fork = (g: Geo): void => {
  // Je eine Gabel vorn und hinten: Die lange Achse des Seilrads liegt zwischen den Zinken
  const top = [-0.35, WY + 0.75] as const, foot = [6.6, -0.2] as const, dx = top[0] - foot[0], dy = top[1] - foot[1], l = Math.hypot(dx, dy), half: P2[] = [];
  half.push([0.34, 0], [0.36, 0.7], [0.2, 2.4], [0.15, l - 5.6], [0.24, l - 4.9], [0.62, l - 4.2], [0.78, l - 3.5], [0.72, l], [0.6, l + 0.12], [0.5, l], [0.5, l - 2.9], [0.4, l - 3.1], [0.3, l - 2.9]);
  const out = [...half, ...half.map(([x, y]) => [-x, y] as const).reverse()];
  for (const z of [-FORK, FORK]) slab(g, out, 0.16, foot[0], foot[1], z, C.chrom, { rz: Math.atan2(-dx, dy), snow: 0.4 });
  g.cyl(0.11, 0.11, 2 * FORK + 0.6, 0, WY - FORK - 0.3, 0, C.chromDunkel, { rx: Math.PI / 2, snow: 0.2 }, 8);
  for (const z of [-FORK - 0.26, FORK + 0.26]) g.ball(0.2, 0, WY, z, C.messing, { snow: 0.2 }, 8);
};
const mill = (g: Geo): void => {
  turn(g, [[1.5, -0.3], [1.5, 0.35], [1.38, 0.5], [1.38, 0.9]], MX, 0, 0, C.holzDunkel, { seg: 24 });
  turn(g, [[1.38, 0.9], [1.28, 1.6], [1.0, 2.5], [0.82, 3.2], [0.86, 3.7], [1.12, 4.2], [1.22, 4.5], [1.22, 4.75]], MX, 0, 0, 0x8c3f2c, { seg: 24, soft: true });
  turn(g, [[1.24, 4.72], [1.3, 4.8], [1.3, 4.95], [1.2, 5.02]], MX, 0, 0, C.messing, { seg: 24 });
  turn(g, [[1.2, 5], [1.16, 5.35], [0.86, 5.85], [0.4, 6.1], [0, 6.14]], MX, 0, 0, 0x8c3f2c, { seg: 24, soft: true });
};

export const foerderturm: Model<TurmState> = {
  name: 'Förderturm',
  area: { x0: -3, x1: 10.4, z0: -3.4, z1: 3.4, top: 16 },
  base: (g) => {
    // Untersetzer mit sechs gedrechselten Beinen
    turn(g, [[3, -0.3], [3, 0.14], [2.9, 0.22], [0, 0.22]], 0, 0, 0, 0xb98a5a, { seg: 28, snow: 0.7 });
    for (const [x, z] of ring(6, 2.2, Math.PI / 6)) turn(g, [[0.24, 0.2], [0.24, 0.4], [0.14, 0.55], [0.2, 1.3], [0.14, 2.1], [0.25, 2.3], [0.25, 2.62]], x, 0, z, C.petrol, { seg: 9, soft: true, snow: 0 });
    turn(g, [[0, 2.6], [2.62, 2.6], [2.72, 2.72], [2.72, 3.12], [2.56, 3.3]], 0, 0, 0, C.chrom, { seg: 30, snow: 0.3 });
    // Glas: Man sieht nur die Innenseite der fernen Wände, davor Kanten und Glanzlichter
    turn(g, [[body(NECK), NECK], [body(6.5), 6.5], [body(FOOT), FOOT], [0, FOOT]], 0, 0, 0, C.glas, { seg: 10, flat: true, snow: 0, glow: 0.14 });
    for (const [sx, sz] of ring(10, 1)) for (const [a, b] of [[FOOT, 6.5], [6.5, NECK]] as const) wire(g, [sx * body(a), a, sz * body(a)], [sx * body(b), b, sz * body(b)], 0.075, 0xe6f0f2, { snow: 0.1 });
    turn(g, [[2.47, FOOT - 0.05], [2.5, FOOT + 0.32], [2.36, FOOT + 0.42]], 0, 0, 0, 0xdbe8ea, { seg: 10, flat: true, snow: 0 });
    // Verschraubte Chromkuppel
    turn(g, [[1.86, NECK - 0.15], [2.02, NECK - 0.1], [2.02, NECK + 0.75], [1.98, NECK + 0.85]], 0, 0, 0, C.chrom, { seg: 30, snow: 0 });
    turn(g, [[1.98, NECK + 0.8], [1.94, NECK + 1.3], [1.68, NECK + 1.85], [1.15, NECK + 2.25], [0.5, NECK + 2.44], [0, NECK + 2.48]], 0, 0, 0, C.chrom, { seg: 30, soft: true, snow: 0.35 });
    // Lagerböcke des Seilrads
    for (const z of [-0.34, 0.34]) for (const s of [-1, 1]) g.beam([s * 0.85, NECK + 1.9, z * 2], [0, WY + 0.1, z], 0.1, C.petrol, { snow: 0.3 });
    fork(g);
    mill(g);
    // Seile: links in den Schacht, rechts zur Mühle
    wire(g, [-R, WY, 0], [-R, NECK + 1.9, 0], 0.035, C.eisen);
    wire(g, [R * 0.87, WY + R * 0.5, 0], [MX - 0.75, 4.05, 0], 0.035, C.eisen);
    // Schachtkragen aus Kork
    turn(g, [[0.86, 0.2], [0.92, 0.2], [0.92, 0.72], [0.66, 0.72], [0.66, 0.24]], -R, 0, 0, 0xc79a68, { seg: 18, snow: 0 });
    dot(g, 0.66, -R, 0.25, 0, C.dunkel, { rx: -Math.PI / 2 }, 18);
  },
  detail: (g) => {
    // Gewinde, Rändel und Streulöcher
    for (const y of [0.05, 0.3, 0.55]) hoop(g, 2.02, 0.035, 0, NECK + y, 0, 0xe3eaee, { seg: 30, snow: 0 });
    for (const [x, z, a] of ring(48, 2.735)) g.box(0.07, 0.36, 0.05, x, 2.74, z, C.chromDunkel, { ry: a, snow: 0 });
    for (const [n, r, y, t] of [[1, 0, 2.49, 0], [6, 0.62, 2.43, 0.2], [11, 1.24, 2.23, 0.55]] as const) for (const [x, z, a] of ring(n, r, 0.3)) {
      if (Math.abs(z) < 0.95 && Math.abs(x) > 0.3 && Math.abs(x) < 1.7 && n > 6) continue;
      dot(g, 0.13, x, NECK + y + 0.03, z, 0x7a4326, { ry: a, rx: -Math.PI / 2 + t, glow: 5 }, 10);
    }
    // Glanzlichter und Eichstriche
    for (const [i, w, y0, y1] of [[0, 0.24, 4.2, 8.9], [1, 0.12, 5.2, 8.4], [9, 0.3, 4.1, 5.8], [3, 0.2, 4.4, 8.8], [6, 0.24, 4.3, 8.6]] as const) {
      const a = ((i + 0.5) / 10) * TAU, k = Math.cos(Math.PI / 10), n = 3;
      for (let j = 0; j < n; j++) { const y = y0 + ((y1 - y0) * (j + 0.5)) / n, r = (body(y) + 0.02) * k; patch(g, w, ((y1 - y0) / n) * 0.94, Math.sin(a) * r, y, Math.cos(a) * r, 0xf7fcff, { ry: a, rx: -0.1, glow: 0.05 }); }
    }
    for (let i = 0; i < 9; i++) { const y = 4.2 + i * 0.58, r = (body(y) + 0.05) * Math.cos(Math.PI / 10), a = 0.12; patch(g, i % 2 ? 0.26 : 0.48, 0.05, Math.sin(a) * r, y, Math.cos(a) * r, C.petrol, { ry: a }); }
    // Radlager, Umlauf mit Geländer, Leiter
    for (const z of [-0.36, 0.36]) g.cyl(0.2, 0.2, 0.18, 0, WY - 0.09, z, C.messing, { rx: Math.PI / 2, snow: 0 }, 10);
    turn(g, [[2.02, NECK + 0.86], [2.5, NECK + 0.86], [2.5, NECK + 0.94], [2.0, NECK + 0.94]], 0, 0, 0, C.petrolDunkel, { seg: 24, snow: 0.6 });
    for (const [x, z] of ring(14, 2.44)) wire(g, [x, NECK + 0.9, z], [x, NECK + 1.55, z], 0.022, C.petrolDunkel);
    for (const y of [1.25, 1.55]) hoop(g, 2.44, 0.022, 0, NECK + y, 0, C.petrolDunkel, { seg: 28, snow: 0 });
    for (const s of [-1, 1]) wire(g, [s * 0.22, 0.2, -2.95], [s * 0.22, NECK + 1.4, -2.3], 0.03, C.eisen);
    for (let i = 0; i < 24; i++) { const y = 0.6 + i * 0.4; wire(g, [-0.22, y, -2.95 + ((y - 0.2) / 10.9) * 0.65], [0.22, y, -2.95 + ((y - 0.2) / 10.9) * 0.65], 0.02, C.eisen); }
    // Führungen des Korbs, Glocke, Anschlagtafel
    for (const s of [-1, 1]) wire(g, [-R + s * 0.52, 0.3, 0.05], [-R + s * 0.52, 2.62, 0.05], 0.03, C.eisen);
    turn(g, [[0.17, 0], [0.14, 0.06], [0.09, 0.2], [0, 0.23]], 0.5, 2.1, 1.7, C.messing, { seg: 12, soft: true, snow: 0 });
    wire(g, [0.5, 2.3, 1.7], [0.5, 2.62, 1.7], 0.02, C.eisen);
    wire(g, [0.5, 2.12, 1.7], [0.5, 1.75, 1.72], 0.01, C.faden);
    g.box(1.0, 0.72, 0.06, 1.0, 0.7, 2.1, C.creme, DRY);
    for (let i = 0; i < 3; i++) { patch(g, 0.18, 0.12, 0.65, 1.28 - i * 0.2, 2.135, [C.salz, C.petrol, C.messing][i]!); for (let k = 0; k < i + 2; k++) dot(g, 0.04, 0.86 + k * 0.13, 1.28 - i * 0.2, 2.135, C.holzTief, undefined, 6); }
    // Grubenlampen unter dem Teller, Salzkrümel auf dem Untersetzer
    for (const [x, z] of ring(3, 1.5, 0.6)) { wire(g, [x, 2.6, z], [x, 2.35, z], 0.015, C.eisen); g.ball(0.11, x, 2.28, z, 0xffd9a0, { snow: 0, glow: 3 }, 7); g.cone(0.22, 0.14, x, 2.32, z, C.petrol, DRY, 9); }
    for (let i = 0; i < 26; i++) { const a = jit(i, 1) * TAU, r = 0.6 + 2 * jit(i, 2); g.box(0.07, 0.07, 0.07, Math.sin(a) * r, 0.22, Math.cos(a) * r, i % 3 ? C.salz : C.gipsBruch, { ry: i, snow: 0 }); }
    // Mühle: Zierringe, Tür des Maschinisten, Seilschlitz, Pfefferkörner
    for (const [r, y] of [[1.4, 0.95], [0.88, 3.05], [0.9, 3.62]] as const) hoop(g, r, 0.05, MX, y, 0, C.messing, { seg: 24, snow: 0 });
    g.box(0.72, 1.35, 0.14, MX, 0.32, 1.36, C.petrol, DRY);
    slab(g, [[-0.44, 0], [0.44, 0], [0.44, 1.1], [0.3, 1.42], [0, 1.54], [-0.3, 1.42], [-0.44, 1.1]], 0.1, MX, 0.32, 1.35, C.messing, DRY);
    g.ball(0.05, MX + 0.24, 0.98, 1.47, C.messing, DRY, 6);
    g.box(1.0, 0.14, 0.5, MX, 0, 1.6, C.gipsBruch, { snow: 0.5 });
    g.box(0.3, 0.5, 0.34, MX - 0.74, 3.8, 0, C.dunkel, DRY);
    for (let i = 0; i < 9; i++) g.ball(0.12, MX - 0.5 + jit(i, 1) * 2.2, 0.08, 1.75 + jit(i, 2) * 0.8, i % 2 ? 0x2b2322 : 0x3d2f2a, { snow: 0.1, sy: 0.92 }, 6);
  },
  parts: [
    {
      name: 'seilrad', at: [0, WY, 0], draw: (g) => {
        turn(g, [[R - 0.24, -0.16], [R + 0.1, -0.16], [R + 0.1, -0.1], [R - 0.05, 0], [R + 0.1, 0.1], [R + 0.1, 0.16], [R - 0.24, 0.16], [R - 0.24, -0.16]], 0, 0, 0, C.petrol, { rx: Math.PI / 2, seg: 30, snow: 0 });
        for (let i = 0; i < 6; i++) { const [x, y] = spin(0, R - 0.2, (i / 6) * TAU); g.beam([0, 0, 0], [x, y, 0], 0.075, i ? C.creme : C.salz, DRY); }
        g.cyl(0.3, 0.3, 0.4, 0, -0.2, 0, C.messing, { rx: Math.PI / 2, snow: 0 }, 12);
      },
    },
    {
      name: 'kurbel', at: [MX, 6.12, 0], draw: (g) => {
        g.cyl(0.13, 0.16, 0.3, 0, 0, 0, C.messing, DRY, 10);
        g.beam([-0.2, 0.3, 0], [1.75, 0.42, 0], 0.075, C.messing, DRY);
        g.cyl(0.05, 0.05, 0.3, 1.7, 0.42, 0, C.messing, DRY, 7);
        turn(g, [[0.12, 0], [0.2, 0.12], [0.22, 0.3], [0.12, 0.46], [0, 0.5]], 1.7, 0.66, 0, 0x8c3f2c, { seg: 12, soft: true, snow: 0 });
      },
    },
    // Abstand zum Glas: Dessen Schatten fällt sonst gestreift auf das Salz
    { name: 'salz', at: [0, FOOT + 0.06, 0], draw: (g) => turn(g, [[0, 0], [2.08, 0], [1.8, 0.6], [1.52, 0.97], [0, 1]], 0, 0, 0, C.salz, { seg: 10, flat: true, snow: 0, glow: 0.7 }) },
    { name: 'korb', at: [-R, 0, 0], draw: (g) => {
      g.cyl(0.46, 0.46, 0.07, 0, 0, 0, C.messing, DRY, 12);
      turn(g, [[0.48, 1.42], [0.3, 1.62], [0, 1.72]], 0, 0, 0, C.messing, { seg: 12, snow: 0 });
      for (const [x, z] of ring(6, 0.43)) wire(g, [x, 0.05, z], [x, 1.45, z], 0.025, C.messing);
      hoop(g, 0.44, 0.03, 0, 0.72, 0, C.messing, { seg: 12, snow: 0 });
      g.ball(0.09, 0, 1.36, 0, 0xffd9a0, { snow: 0, glow: -2.4 }, 7);
    } },
    { name: 'seil', at: [-R, 2.65, 0], draw: (g) => wire(g, [0, -1, 0], [0, 0, 0], 0.035, C.eisen) },
  ],
  pose: ({ lift, fill }) => {
    const y = -1.95 + clamp(lift) * (LIFT - 0.45), a = (clamp(lift) * LIFT * 4) / R;
    return {
      // Rad und Kurbel laufen übersetzt, damit man die Bewegung auch von fern sieht
      seilrad: { rz: a }, kurbel: { ry: a * 0.8 },
      salz: { sy: Math.max(0.02, clamp(fill)) * (NECK - FOOT - 0.5) },
      korb: { y }, seil: { sy: Math.max(0.01, 2.65 - y - 1.7) },
    };
  },
  lamps: [lamp(0, 2.3, 0, 5.5, 0.9), lamp(0, 7, 0, 7, 0.35, 0xff9fb4), lamp(MX, 1.8, 2.4, 3.2, 0.5)],
  windows: [windowAt(MX + 1.02, 2.35, 0.55, 1.05, 0.55, 0.75, KIND.pflanze)],
  signs: [],
  smokes: [],
};
