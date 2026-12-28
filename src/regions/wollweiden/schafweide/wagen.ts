import { smooth } from '../../../core/math.ts';
import { C, DRY, TAU, button, circle, crook, dot, model, skein, slab, stick, surface, turn, windowAt, ring, yarn, type Surface } from './kit.ts';
import { stitches } from './strick.ts';
import type { Model } from '../../model.ts';
import type { Raum } from '../raum.ts';

/*
 * Zwirns Schäferwagen: Eisstiele als Wände, Mantelknöpfe als Räder, ein Dach aus Cord. Der Ofen ist ein Fingerhut.
 * Klappe nach +z, Tür bei +x. Drinnen links das Bett, rechts der Ofen, dazwischen das Abendessen von gestern.
 */
const L = 5.2, D = 2.7, F = 1.05, E = 2.75, TOP = 3.75, H = E - F;
/** Klappenöffnung */
const HOLE = { x0: -1.95, x1: 1.75, y0: 1.72, y1: 2.66 } as const;
const WALL = [0x6f9db0, 0x7eabbd, 0x638fa3], CORD = 0xb5552f;
const roof = (k: number): Surface => (u, v) => { const a = (v - 0.5) * 2.5, z = Math.sin(a) / Math.sin(1.25); return [(u - 0.5) * (L + 0.7), E - 0.1 + (TOP - E) * (Math.cos(a) - Math.cos(1.25)) / (1 - Math.cos(1.25)) + k, z * (D / 2 + 0.3 + k)]; };
const cordRoof: Surface = (u, v) => { const q = roof(0)(u, v), i = Math.round(v * 44) % 2; return [q[0], q[1] + i * 0.055, q[2]]; };
/** Giebel: endet knapp vor den Außenseiten der Längswände. */
const arch = (r: number, a0 = D / 2 - 0.005): [number, number][] => [[-a0, 0], [a0, 0], [a0, H], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = 1.25 - ((i + 0.5) / 9) * 2.5; return [(Math.sin(a) / Math.sin(1.25)) * D * 0.5, H - r + (TOP - E) * (Math.cos(a) - Math.cos(1.25)) / (1 - Math.cos(1.25))]; }), [-a0, H]];
const quilt: Surface = (u, v) => { const s = (v - 0.5) * 2; return [-2.42 + u * 1.55, 1.79 + 0.11 * (1 - s ** 4) + 0.03 * Math.sin(u * 9) * (1 - Math.abs(s)), -0.72 - s * 0.5]; };

/** Wie weit die Klappe offen steht, 0 bis 1. Zwirn schließt sie zur Nacht. */
export const klappe = (hour: number): number => smooth(6.4, 6.7, hour) * smooth(20.8, 20.5, hour);

export type WagenState = { /** 0 zu, 1 offen */ readonly klappe: number; readonly tür: number };
export const wagen: Model<WagenState> = model<WagenState>({
  name: 'schäferwagen', area: { x0: -4.9, x1: 4.2, z0: -1.8, z1: 3.1, top: 5.4 },
  base: (g) => {
    g.box(L, 0.16, D, 0, F - 0.16, 0, C.holzDunkel);
    for (const z of [-0.75, 0.75]) g.box(L + 0.5, 0.18, 0.2, 0, F - 0.34, z, 0x5f3f27);
    // Räder: vier Mantelknöpfe auf zwei Stricknadeln
    for (const x of [-1.75, 1.75]) {
      g.beam([x, 0.66, -1.62], [x, 0.66, 1.62], 0.07, C.stahl, DRY);
      for (const z of [-1.5, 1.5]) button(g, 0.66, C.senf, x, 0.66, z, { rx: Math.PI / 2, snow: 0.2, fine: 24, thread: C.beere });
      for (const z of [-0.75, 0.75]) g.box(0.26, 0.24, 0.26, x, 0.6, z, C.holzDunkel);
    }
    // Rückwand und Front als dünne Tafel, Eisstiele kommen in der Nähe dazu
    g.box(L, H, 0.08, 0, F, -D / 2 + 0.04, WALL[0]!, { snow: 0.1 });
    g.box(HOLE.x0 + L / 2, H, 0.08, (HOLE.x0 - L / 2) / 2, F, D / 2 - 0.04, WALL[0]!, { snow: 0.1 });
    g.box(L / 2 - HOLE.x1, H, 0.08, (HOLE.x1 + L / 2) / 2, F, D / 2 - 0.04, WALL[0]!, { snow: 0.1 });
    g.box(HOLE.x1 - HOLE.x0, HOLE.y0 - F, 0.08, (HOLE.x0 + HOLE.x1) / 2, F, D / 2 - 0.04, WALL[0]!, { snow: 0.1 });
    g.box(HOLE.x1 - HOLE.x0, E - HOLE.y1, 0.08, (HOLE.x0 + HOLE.x1) / 2, HOLE.y1, D / 2 - 0.04, WALL[0]!, { snow: 0.1 });
    for (const s of [-1, 1]) slab(g, arch(0.2), 0.08, s * (L / 2 + 0.006) - (s > 0 ? 0.08 : 0), F, 0, WALL[1]!, { ry: Math.PI / 2, snow: 0.1 });
    surface(g, 1, 44, cordRoof, CORD, { snow: 0.55, flip: true, hard: true, tint: (_i, j) => (j % 2 ? 0xc9653a : 0x9c4526) });
    // Ofenrohr mit Fingerhut
    g.cyl(0.15, 0.15, 1.75, 1.75, TOP - 0.75, -0.55, C.eisen, DRY, 12);
    turn(g, [[0.33, 0], [0.26, 0.42], [0.19, 0.5], [0, 0.52]], 1.75, TOP + 1.02, -0.55, C.stahl, { seg: 14, snow: 0.6 });
    // Deichsel: Häkelnadel mit Öse
    g.beam([-L / 2, F - 0.25, 0], [-4.25, 0.32, 0], 0.09, C.messing, DRY);
    ring(g, 0.2, 0.06, -4.42, 0.24, 0, C.messing, { rx: Math.PI / 2, snow: 0 });
    // Treppe an der Tür: drei halbe Wäscheklammern
    for (let i = 0; i < 3; i++) g.box(0.42, 0.12, 1.05, L / 2 + 0.28 + i * 0.4, F - 0.26 - i * 0.3, 0, C.holzHell, { snow: 0.6 });
    for (const z of [-0.45, 0.45]) g.beam([L / 2, F - 0.2, z], [L / 2 + 1.35, 0, z], 0.06, C.holzDunkel);
  },
  detail: (g) => {
    const plank = (x: number, y: number, h: number, z: number, s: number, i: number) => stick(g, 0.29, h, 0.05, x, y, z + s * 0.03, WALL[(i * 7) % 3]!, { snow: 0.1 });
    for (let i = 0; i < 17; i++) {
      const x = -L / 2 + 0.18 + i * 0.303;
      plank(x, F - 0.08, H + 0.06, -D / 2, -1, i);
      if (x < HOLE.x0 - 0.1 || x > HOLE.x1 + 0.1) plank(x, F - 0.08, H + 0.06, D / 2, 1, i);
      else plank(x, F - 0.08, HOLE.y0 - F + 0.04, D / 2, 1, i);
    }
    g.box(HOLE.x1 - HOLE.x0 + 0.24, 0.09, 0.34, (HOLE.x0 + HOLE.x1) / 2, HOLE.y0 - 0.084, D / 2 + 0.08, C.holzHell, { snow: 0.35 });
    for (const x of [HOLE.x0, HOLE.x1]) g.box(0.1, 1.0, 0.12, x, HOLE.y0, D / 2 + 0.03, C.creme, DRY);
    // Außen: Hirtenstab, Futtersack mit Fusseln, Laterne, Bremsklotz aus Radiergummi, Dachnaht
    g.at(-2.1, 0, D / 2 + 0.55, 0, () => crook(g, 1.75, C.messing, { rx: -0.2 }));
    g.ball(0.42, -2.9, 0.4, 1.1, C.leinen, { snow: 0.4, sy: 1.05 }, 10);
    ring(g, 0.2, 0.06, -2.9, 0.82, 1.1, C.beere, { rx: Math.PI / 2, snow: 0.2 });
    g.cone(0.24, 0.26, -2.9, 0.82, 1.1, C.leinen, { snow: 0.4, rx: Math.PI }, 9);
    for (const s of [-1, 1]) g.box(0.34, 0.22, 0.3, 1.75 + s * 0.68, 0, 1.5, s > 0 ? 0xd98a92 : C.himmel, { rz: s * 0.5, snow: 0.3 });
    for (const s of [-1, 1]) yarn(g, Array.from({ length: 23 }, (_, i) => { const q = roof(0.075)(s > 0 ? 0.985 : 0.015, 0.02 + (i / 22) * 0.96); return [q[0] + (i % 2 ? 0.05 : -0.05), q[1], q[2]] as const; }), 0.022, C.wolle, { n: 44, sides: 3 });
    // Vierzehn Kerben neben der Tür, bei neun wird die Schrift unleserlich
    for (let i = 0; i < 14; i++) g.box(0.012, 0.2 - (i > 8 ? (i - 8) * 0.018 : 0), 0.028, L / 2 + 0.012, 1.95, -1.12 + i * 0.045, C.papier, { snow: 0, rx: i > 8 ? (i - 8) * 0.12 : i % 5 === 4 ? 0.7 : 0 });
    slab(g, circle(0.1, 8), 0.02, L / 2 + 0.01, 2.35, 0.98, C.messing, { ry: Math.PI / 2, snow: 0 });
  },
  parts: [
    { name: 'klappe', at: [(HOLE.x0 + HOLE.x1) / 2, HOLE.y1 + 0.03, D / 2 + 0.06], draw: (g) => {
      const w = HOLE.x1 - HOLE.x0 + 0.16, h = HOLE.y1 - HOLE.y0 + 0.04;
      for (let i = 0; i < 12; i++) g.box(w / 12 - 0.015, h, 0.05, -w / 2 + (i + 0.5) * (w / 12), -h, 0, i % 2 ? C.creme : C.beere, DRY);
      for (const y of [-0.16, -h + 0.1]) g.box(w - 0.1, 0.08, 0.04, 0, y, 0.04, C.holzHell, DRY);
      for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) g.cyl(0.05, 0.05, 0.24, x, -0.12, 0, C.messing, { snow: 0, rz: Math.PI / 2 }, 7);
    } },
    { name: 'tür', at: [L / 2 + 0.05, F, -0.42], draw: (g) => {
      g.box(0.07, 1.72, 0.86, 0, 0, 0.43, C.beere, DRY);
      g.box(0.03, 0.05, 0.7, 0.045, 0.75, 0.43, 0x7c2438, DRY);
      dot(g, 0.17, 0.04, 1.28, 0.43, 0xffc98a, { ry: Math.PI / 2, glow: 1.4, n: 14 });
      ring(g, 0.18, 0.035, 0.045, 1.28, 0.43, C.creme, { ry: Math.PI / 2, snow: 0 });
      g.ball(0.05, 0.07, 0.8, 0.76, C.messing, DRY, 7);
    } },
  ],
  pose: ({ klappe, tür }) => ({ klappe: { rx: -1.75 * klappe }, tür: { ry: 1.9 * tür } }),
  lamps: [{ x: 0.2, y: 1.6, z: 3.4, r: 4.6, color: C.warm, power: 0.85 }, { x: 3.4, y: 1, z: 0, r: 4, color: C.warm, power: 0.35 }],
  windows: [windowAt(-L / 2 - 0.02, 2.2, 0, -Math.PI / 2, 0.9, 0.8, 5)],
  signs: [{ text: 'Zwirn. Bitte leise zählen.', w: 2.6, h: 0.34, o: { bg: '#3b2a24', fg: '#f3e0b5', px: 160, border: '' }, at: [-0.1, HOLE.y0 - 0.38, D / 2 + 0.075], ry: 0 }],
  smokes: [[1.75, TOP + 1.65, -0.55]],
});

/* ------------------------------------------------------------------- Drinnen */
const LAMPE = { x: -0.7, y: 2.62, z: 0.1 } as const;
const REIHEN = [0x8a2446, 0xf4efe4, 0x6a3f9a, 0xe0a41c, 0xe8588c, 0x2d6f88, 0x3a62ae, 0x3aa39c, 0x9aa1a8, 0x35b0a8, 0x2b2a33, 0xef7d22, 0xc9ad82, 0xf6e27a];
const bett: Surface = (u, v) => { const q = quilt(u, v); return [q[0] + 0.52, q[1], q[2]]; };

export const wagenRaum: Raum = {
  plan: [{
    box: { x0: -L / 2 + 0.1, x1: L / 2 - 0.1, y0: F + 0.03, y1: TOP - 0.1, z0: -D / 2 + 0.09, z1: D / 2 - 0.06 },
    lights: [
      { kind: 'fenster', at: [(HOLE.x0 + HOLE.x1) / 2, (HOLE.y0 + HOLE.y1) / 2, D / 2 - 0.06], size: [HOLE.x1 - HOLE.x0, HOLE.y1 - HOLE.y0], ry: Math.PI, on: (w) => klappe(w.hour) },
      { kind: 'lampe', at: [LAMPE.x, LAMPE.y - 0.08, LAMPE.z], power: 0.7 },
      // Der Fingerhut heizt immer, auch ohne Strom.
      { kind: 'ofen', at: [1.72, F + 0.6, 0.1], power: 0.6 },
    ],
  }],
  bewegt: [],
  fest: (g) => {
    // Haut: Bretter, Dielen, unter dem Cord das Futter
    g.box(L - 0.2, H - 0.05, 0.02, 0, F, -D / 2 + 0.1, 0xe3c793, { stuff: 'latten' });
    g.box(L - 0.2, HOLE.y0 - F, 0.02, 0, F, D / 2 - 0.09, 0xe3c793, { stuff: 'latten' });
    for (const [a, b] of [[-L / 2 + 0.1, HOLE.x0], [HOLE.x1, L / 2 - 0.1]] as const) g.box(b - a, E - HOLE.y0, 0.02, (a + b) / 2, HOLE.y0, D / 2 - 0.09, 0xe3c793, { stuff: 'latten' });
    for (const s of [-1, 1]) slab(g, arch(0.27), 0.02, s * (L / 2 - 0.12), F, 0, 0xd9b97f, { ry: Math.PI / 2, stuff: 'latten' });
    g.box(L - 0.2, 0.03, D - 0.18, 0, F, 0, 0xa06a3a, { stuff: 'bretter' });
    surface(g, 1, 14, roof(-0.05), 0xd9c39c, { stuff: 'stoff' });
    // Bett
    g.box(1.95, 0.5, 1.1, -1.55, F + 0.02, -0.72, C.holz, { stuff: 'holz' });
    g.box(1.85, 0.18, 1.0, -1.58, F + 0.52, -0.72, C.papier, { stuff: 'stoff' });
    g.box(0.1, 1.006, 1.11, -2.42, F + 0.014, -0.72, C.holzDunkel, { stuff: 'holz' });
    g.ball(0.26, -2.12, 1.86, -0.72, 0xf7f1e4, { sz: 1.5, sy: 0.5, stuff: 'stoff' }, 10);
    surface(g, 14, 8, bett, 0xffffff, { stuff: 'stoff', tint: (i) => REIHEN[i]! });
    // Ofen: Fingerhut auf drei Stecknadelbeinen
    turn(g, [[0, 0.22], [0.42, 0.22], [0.45, 0.26], [0.45, 0.32], [0.41, 0.36], [0.37, 0.92], [0.28, 1.04], [0, 1.08]], 1.75, F, -0.55, C.stahl, { seg: 20, stuff: 'metall' });
    for (let k = 0; k < 3; k++) { const a = k * 2.09 + 0.5; g.cyl(0.035, 0.035, 0.26, 1.75 + Math.sin(a) * 0.32, F, -0.55 + Math.cos(a) * 0.32, C.eisen, {}, 6); }
    g.cyl(0.13, 0.13, TOP - F - 1.5, 1.75, F + 1.06, -0.55, C.eisen, { stuff: 'metall' }, 10);
    // Tisch und Wandbord
    turn(g, [[0.28, 0], [0.28, 0.06], [0.07, 0.1], [0.07, 0.5], [0.42, 0.52], [0.42, 0.58], [0, 0.58]], 0.55, F, 0.45, C.holzHell, { seg: 16, stuff: 'holz' });
    g.box(1.7, 0.05, 0.26, 0.1, 2.32, -D / 2 + 0.24, C.holzDunkel, { stuff: 'holz' });
  },
  nah: (g) => {
    // Gestrickte Decke in vierzehn Farbreihen, eine je Schaf
    stitches(g, 14, 9, bett, (i) => REIHEN[i]!, { lift: 0.03, stuff: 'stoff' });
    yarn(g, Array.from({ length: 7 }, (_, i) => [-1.75 + i * 0.22, 1.72, -0.2 + 0.012 * (i % 2)] as const), 0.03, C.wolle, { n: 14 });
    // Der linke Pantoffel. Im rechten wohnt Fussel.
    g.at(-0.75, 1.76, -0.5, 0.5, () => { g.box(0.11, 0.022, 0.27, 0, 0, 0, C.leinen, { stuff: 'stoff' }); g.ball(0.07, 0, 0.045, 0.065, C.beere, { sy: 0.75, sz: 1.15, stuff: 'stoff' }, 8); g.ball(0.024, 0, 0.1, 0.07, C.wolle, {}, 5); });
    // Löcher des Fingerhuts, Glut hinter der Klappe, Kessel
    for (let k = 0; k < 40; k++) { const j = k % 4, a = (Math.floor(k / 4) / 10) * TAU + (j % 2) * 0.31; if (Math.abs(Math.sin(a / 2)) < 0.36 || Math.cos(a) < -0.5) continue; const y = 0.47 + j * 0.12, r = 0.415 - (y - 0.36) * 0.075; dot(g, 0.028, 1.75 + Math.sin(a) * r, F + y, -0.55 + Math.cos(a) * r, 0x7e8a92, { ry: a, n: 6 }); }
    g.box(0.36, 0.3, 0.03, 1.75, F + 0.44, -0.13, C.eisen, { stuff: 'metall' });
    g.box(0.27, 0.2, 0.03, 1.75, F + 0.49, -0.12, 0xff7a2a, { glow: -1.9 });
    for (const x of [-0.07, 0.07]) g.box(0.02, 0.2, 0.012, 1.75 + x, F + 0.49, -0.1, C.eisen);
    turn(g, [[0.12, 0], [0.17, 0.05], [0.15, 0.2], [0.06, 0.24], [0, 0.26]], 1.62, F + 1.07, -0.42, C.beere, { seg: 12, soft: true });
    // Unberührter Teller, daneben der Löffel
    turn(g, [[0.12, 0.59], [0.24, 0.63], [0.23, 0.64], [0.1, 0.61], [0, 0.61]], 0.55, F, 0.45, 0xf5f1e8, { seg: 16 });
    for (const [x, z, c] of [[0.5, 0.4, 0xd9893a], [0.6, 0.42, 0x7a9a45], [0.55, 0.52, 0xe8cf8a]] as const) g.ball(0.07, x, F + 0.66, z, c, { sy: 0.6 }, 7);
    g.beam([0.82, F + 0.6, 0.35], [0.86, F + 0.6, 0.6], 0.015, C.stahl, { stuff: 'metall' });
    // Knäuel, Leine mit Socken und dem einen Handschuh, Uhr aus einem Knopf
    g.stuff = 'stoff';
    [C.beere, C.senf, C.petrol, C.flieder, C.himmel].forEach((c, i) => skein(g, 0.14, -0.55 + i * 0.32, 2.49, -D / 2 + 0.24, c, 2));
    yarn(g, [[0.7, 2.5, 0.75], [1.4, 2.42, 0.4], [2.35, 2.52, 0.3]], 0.012, C.wolle, { n: 8, sides: 3 });
    for (const [x, z, c] of [[1.05, 0.58, C.senf], [1.35, 0.42, C.senf], [1.85, 0.34, C.petrol]] as const) { g.box(0.1, 0.24, 0.05, x, 2.18, z, c); g.box(0.1, 0.09, 0.17, x, 2.14, z + 0.06, c); g.box(0.105, 0.05, 0.055, x, 2.376, z, C.creme); }
    g.box(0.11, 0.06, 0.05, 1.6, 2.36, 0.37, C.creme); g.ball(0.068, 1.6, 2.28, 0.37, C.beere, { sy: 1.35, sz: 0.5 }, 7); g.ball(0.026, 1.67, 2.3, 0.37, C.beere, { sy: 1.6, rz: -0.6 }, 5);
    // Vorhang, zur Seite gezogen
    for (const s of [-1, 1]) surface(g, 8, 4, (u, v) => { const x = s < 0 ? HOLE.x0 - 0.06 : HOLE.x1 + 0.06, p = 1 - Math.abs(v - 0.35) * 0.5; return [x - s * (s < 0 ? u : 1 - u) * (s < 0 ? 0.34 : 0.2) * p, 1.74 + v * 0.98, D / 2 - 0.13 + Math.sin(u * 15) * 0.025]; }, C.beere, { tint: (i, k) => ((i >> 1) + k) % 2 ? 0x9a3048 : 0xb8566a, both: true });
    // Wandbehang: vierzehn Schafe, bei neun ist der Faden ausgegangen
    g.box(0.98, 0.5, 0.015, -1.68, 2.02, -D / 2 + 0.115, C.moos);
    for (const y of [2.0, 2.5]) g.box(1.04, 0.035, 0.03, -1.68, y, -D / 2 + 0.12, C.holzDunkel, { stuff: 'holz' });
    for (let i = 0; i < 14; i++) { const x = -2.05 + (i % 5) * 0.185 + (i > 9 ? 0.09 : 0), y = 2.4 - Math.floor(i / 5) * 0.15; if (i < 9) g.ball(0.05, x, y, -D / 2 + 0.125, C.wolle, { sx: 1.3, sz: 0.35 }, 6); else g.box(0.09, 0.012, 0.006, x, y, -D / 2 + 0.126, C.creme, { rz: 0.2 }); if (i < 9) dot(g, 0.022, x + 0.07, y + 0.012, -D / 2 + 0.144, C.dunkel, { n: 6 }); }
    g.stuff = 'lack';
    button(g, 0.17, C.creme, 0.95, 2.05, -D / 2 + 0.13, { rx: Math.PI / 2, fine: 14 });
    // Leselampe über dem Bett
    g.beam([LAMPE.x, 3.55, LAMPE.z], [LAMPE.x, LAMPE.y + 0.13, LAMPE.z], 0.012, C.eisen);
    turn(g, [[0.24, -0.02], [0.1, 0.14], [0, 0.15]], LAMPE.x, LAMPE.y, LAMPE.z, C.petrol, { seg: 12 });
    turn(g, [[0, 0.13], [0.1, 0.12], [0.23, -0.02]], LAMPE.x, LAMPE.y, LAMPE.z, C.creme, { seg: 12 });
    g.ball(0.08, LAMPE.x, LAMPE.y + 0.01, LAMPE.z, C.warm, { glow: 3.2, stuff: 'birne' }, 8);
  },
};
