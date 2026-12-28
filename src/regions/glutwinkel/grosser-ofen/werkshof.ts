import { TAU, clamp, lerp, makeRng, noise2 } from '../../../core/math.ts';
import type { Model, V3 } from '../../model.ts';
import { HAUL } from './takt.ts';
import { grid, mix, steps } from '../../flaechen.ts';
import { C, DRY, arc, circle, flat, icicle, loop, mug, pin, pipe, plate, polar, put, rounded, route, sparrow, spin, star, type P2 } from './kit.ts';

/* ------------------------------------------------------------ Blasebalg */
/** `hub` 0 zusammengedrückt … 1 aufgezogen */
export type BalgState = { readonly hub: number };
const JOINT: V3 = [3.1, 2.5, 0], LOW = 0.1, HIGH = 0.44, POST: V3 = [-6.2, 4.5, 0], ARM = 2.35, ROD = 0.75;
/** Halbe Breite des Balgs im Abstand s vom Gelenk */
const pear = (s: number): number => 0.35 + 2.05 * Math.sin(clamp(s / 6.4) * 2.55) ** 0.8;
const board = (grow: number): P2[] => { const a = steps(18, 0, 6.4).map((s): P2 => [-s, pear(s) + grow]); return [...a, ...a.map(([x, z]): P2 => [x, -z]).reverse()]; };

export const blasebalg: Model<BalgState> = {
  name: 'Blasebalg',
  area: { x0: -9.6, x1: 12, z0: -2.7, z1: 2.7, top: 6.4 },
  base: (g) => {
    put(g, plate(board(0.12), 0.24), JOINT[0], JOINT[1] - 0.24, 0, C.holz, { rx: -Math.PI / 2, snow: 0.2 });
    // Bock aus Bauklötzen
    for (const x of [1.4, -2.2]) { for (const s of [-1, 1]) g.box(0.6, 2, 0.6, x, -0.1, s * 1.35, C.holzDunkel, DRY); g.box(0.7, 0.38, 3.7, x, 1.88, 0, C.balken, { snow: 0.3 }); g.box(0.9, 0.24, 3.9, x, -0.1, 0, C.balken); }
    // Düse: taucht über den Rand des Untersetzers unter den Topf
    pipe(g, route([[2.7, 2.55, 0], [5.4, 2.55, 0], [8.4, 1.95, 0], [11.4, 1.2, 0]], 1, 1), (s) => lerp(0.62, 0.36, clamp(s / 6)), C.messing, { seg: 12, snow: 0.15, caps: true, glow: -0.02 });
    // Galgen
    for (const s of [-1, 1]) { g.beam([POST[0] - 0.9, -0.1, s * 0.55], [POST[0], POST[1] + 0.35, s * 0.4], 0.14, C.holzDunkel, DRY); g.beam([POST[0] + 0.9, -0.1, s * 0.55], [POST[0], POST[1] + 0.35, s * 0.4], 0.14, C.holzDunkel, DRY); }
    g.box(2.6, 0.2, 1.6, POST[0], -0.08, 0, C.balken);
  },
  detail: (g) => {
    g.beam([POST[0], POST[1], -0.62], [POST[0], POST[1], 0.62], 0.1, C.messing, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const q = 0.5 + i * 0.68; g.ball(0.065, JOINT[0] - q, JOINT[1] - 0.12, s * (pear(q) + 0.12), C.messing, DRY, 6); }
    spin(g, [[0.66, -0.14], [0.74, 0], [0.66, 0.14]], C.stahl, { at: [3.35, 2.55, 0], seg: 12, soft: true, snow: 0 });
    // Trittspuren der Freiwilligen, ein Podest, Tee für die Schicht
    for (let i = 0; i < 6; i++) g.box(2.2, 0.08, 0.3, -8.6, 0.02, -0.95 + i * 0.36, C.holz, { snow: 0.3 });
    g.box(0.7, 0.7, 0.7, -8.2, 0, -1.9, C.holz, { ry: 0.3 });
    mug(g, -8.3, 0.7, -1.9, C.petrol);
    mug(g, -8.05, 0.7, -1.75, C.rot);
    // Zwei Lagen Flicken, sorgfältig vernäht
    g.at(-1.2, 0, 3.4, 0.2, () => {
      g.box(1.5, 0.16, 0.5, 0, 0.57, 0, C.holz);
      for (const s of [-1, 1]) g.box(0.14, 0.6, 0.42, s * 0.6, 0, 0, C.holzDunkel, DRY);
      g.cyl(0.2, 0.2, 0.34, -0.4, 0.71, 0, C.creme, DRY, 10);
      for (const y of [0.71, 1.02]) g.cyl(0.26, 0.26, 0.05, -0.4, y, 0, C.holz, DRY, 10);
      put(g, plate(rounded(0.6, 0.4, 0.08), 0.03), 0.3, 0.75, 0, C.leder, { rx: -Math.PI / 2, snow: 0 });
    });
  },
  parts: [
    {
      name: 'leder', at: JOINT,
      draw: (g) => {
        g.snow = 0;
        // Höhe wächst mit dem Abstand vom Gelenk: So passen `sx` und `sy` bei jeder Öffnung genau unter das Brett.
        const top = Math.tan(HIGH), pts = steps(14, 0.04, 6.4), n = pts.length, rim: P2[] = [...pts.map((s): P2 => [s, pear(s)]), ...pts.map((s): P2 => [s, -pear(s)]).reverse()];
        grid(g, rim.map((_, i) => i), steps(10, 0, 1), (i, v) => { const [s, z] = rim[i]!, f = Math.round(v * 10) % 2 ? 0.02 : -0.3 * clamp(s / 3), k = i < n ? 1 : -1; return [-s - (i === n - 1 || i === n ? f * 0.8 : 0), v * s * top, z + k * f]; }, 0, { snow: 0, flip: true, cell: (_i, j) => (j % 2 ? C.leder : 0x74432e) });
      },
    },
    {
      name: 'brett', at: JOINT,
      draw: (g) => {
        g.snow = 0.25;
        put(g, plate(board(0.12), 0.24), 0, 0, 0, C.holz, { rx: -Math.PI / 2 });
        put(g, plate(star(1.05), 0.06), -3.9, 0.23, 0, C.creme, { rx: -Math.PI / 2, rz: 0 });
        put(g, plate(star(0.62), 0.05), -3.9, 0.29, 0, C.rot, { rx: -Math.PI / 2 });
        for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const q = 0.5 + i * 0.68; g.ball(0.06, -q, 0.12, s * (pear(q) + 0.12), C.messing, DRY, 6); }
        g.beam([-6.2, 0.12, 0], [-7.6, 0.12, 0], 0.19, C.holzDunkel);
        g.ball(0.27, -7.7, 0.12, 0, C.holzDunkel, {}, 9);
      },
    },
    { name: 'hebel', at: POST, draw: (g) => { g.beam([-ARM - 0.2, 0, 0], [ARM + 0.2, 0, 0], 0.16, C.holz, DRY); for (const x of [-ARM, 0, ARM]) g.cyl(0.13, 0.13, 0.44, x, -0.22, 0, C.messing, { snow: 0, rx: Math.PI / 2 }, 8); } },
    { name: 'stange', at: [0, 0, 0], draw: (g) => { g.beam([0, 0, 0], [0, -1, 0], 0.07, C.stahl, DRY); } },
    {
      name: 'seil', at: [0, 0, 0],
      draw: (g) => { for (const s of [-1, 1]) { g.beam([0, 0, 0], [0, -1.15, s * 0.5], 0.03, 0xd9c7a0, DRY); g.beam([0, -1.15, s * 0.5], [0, -2, s * 0.5], 0.03, 0xd9c7a0, DRY); } g.beam([0, -2, -0.72], [0, -2, 0.72], 0.07, C.rot, DRY); },
    },
  ],
  pose: ({ hub }) => {
    const phi = lerp(LOW, HIGH, clamp(hub));
    // Knauf am Brett, daran die Stange; der Hebel folgt, das Zugseil hängt immer senkrecht.
    const hx = JOINT[0] - 7.7 * Math.cos(phi) - 0.12 * Math.sin(phi), hy = JOINT[1] + 7.7 * Math.sin(phi);
    const tilt = Math.asin(clamp((hy + ROD - POST[1]) / ARM, -0.95, 0.95)), ex = POST[0] + ARM * Math.cos(tilt), ey = POST[1] + ARM * Math.sin(tilt);
    return {
      leder: { sx: Math.cos(phi), sy: Math.sin(phi) / Math.tan(HIGH) }, brett: { rz: -phi }, hebel: { rz: tilt },
      stange: { x: ex, y: ey, rz: Math.atan2(hx - ex, ey - hy), sy: Math.hypot(ex - hx, ey - hy) },
      seil: { x: POST[0] - ARM * Math.cos(tilt), y: POST[1] - ARM * Math.sin(tilt) },
    };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};

/* ----------------------------------------------------------- Sandbunker */
export type BunkerState = {
  /** Vorrat 0 … 1 */
  readonly sand: number;
  /** Fingerhut-Wagen: 0 unter dem Trichter … 1 vor dem Ofen */
  readonly fahrt: number;
  /** Was der Wagen trägt */
  readonly ladung: 'leer' | 'sand' | 'glas';
};
const APEX = 2.48, MOUTH = 7.2, TRACK = 1.9;

export const sandbunker: Model<BunkerState> = {
  name: 'Sandbunker',
  area: { x0: -12.2, x1: 7.2, z0: -5.2, z1: 5.2, top: 9 },
  base: (g) => {
    // Küchentrichter in Emaille
    const hue = (_a: number, y: number) => mix(C.email, 0xc2ccd0, clamp((6 - y) / 4) * 0.6);
    spin(g, [[0.62, 2.35], [0.92, 3.4], [4.6, MOUTH]], 0, { seg: 40, shade: hue, snow: 0 });
    spin(g, [[4.6, MOUTH], [4.85, MOUTH + 0.1], [4.82, MOUTH + 0.32], [4.55, MOUTH + 0.3], [4.45, MOUTH]], C.emailBlau, { seg: 40, soft: true, snow: 0.45 });
    spin(g, [[4.45, MOUTH + 0.02], [0.78, 3.25]], 0, { seg: 40, shade: (_a, y) => mix(0xaab6ba, C.email, (y - 3) / 4), snow: 0 });
    // Gestell
    for (const k of [0, 1, 2, 3]) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, b = a + Math.PI / 2;
      g.beam(polar(4.5, -0.1, a), polar(3.7, 6.05, a), 0.2, C.holzDunkel, DRY);
      g.box(0.8, 0.3, 0.8, ...polar(4.5, -0.12, a) as [number, number, number], C.ziegel, { ry: a });
      if (k !== 3) g.beam(polar(4.35, 1.1, a), polar(3.85, 4.9, b), 0.09, C.holz, DRY);
      g.beam(polar(3.95, 4.2, a), polar(3.95, 4.2, b), 0.12, C.holz, { snow: 0.3 });
    }
    spin(g, [[3.45, 5.9], [3.95, 5.9], [3.95, 6.15], [3.55, 6.15]], C.eisen, { seg: 32, snow: 0.2 });
    // Gleis zum Ofen
    for (const s of [-1, 1]) g.box(HAUL + 2.6, 0.12, 0.1, -HAUL / 2 - 0.2, 0.12, s * 0.62, C.stahl, DRY);
  },
  detail: (g) => {
    const rng = makeRng(61);
    for (let i = 0; i < 20; i++) g.box(0.24, 0.12, 1.9, 0.9 - i * 0.61, 0, 0, i % 5 ? C.holz : 0xe0b976, { ry: rng.range(-0.05, 0.05), snow: 0.5 });
    g.box(0.5, 0.75, 1.7, 1.35, 0, 0, 0xd98a92, { snow: 0.4 }); // Prellbock: ein halber Radiergummi
    g.box(0.52, 0.3, 1.72, 1.35, 0, 0, 0x5c7a96, { snow: 0 });
    // Griff und Öse des Trichters
    pipe(g, route([[4.6, 7.2, -0.5], [6, 6.9, -0.5], [6, 4.6, -0.2], [3, 5.05, 0]], 0.7, 1), 0.16, C.emailBlau, { seg: 7, snow: 0.2 });
    // Abgeplatzte Stellen
    for (const [a, y, r] of [[0.5, 6.2, 0.26], [0.62, 5.7, 0.15], [-0.9, 6.6, 0.2], [2.2, 6, 0.3], [-0.25, 4.9, 0.14]] as const) {
      const R = lerp(0.92, 4.6, (y - 3.4) / 3.8) + 0.02, [x, , z] = polar(R, 0, a);
      put(g, flat(Array.from({ length: 9 }, (_, i): P2 => { const w = (i / 9) * TAU, q = r * (0.75 + 0.35 * noise2(i * 2.7, a * 9)); return [Math.cos(w) * q, Math.sin(w) * q]; })), x + Math.sin(a) * 0.01, y, z + Math.cos(a) * 0.01, 0x3a3f45, { ry: a, rx: 0.77, snow: 0 });
    }
    // Drehschieber am Auslauf
    g.box(1.6, 0.14, 1.6, 0, 2.62, 0, C.eisen, DRY);
    g.beam([0.7, 2.69, 0.5], [1.5, 2.69, 1.3], 0.05, C.stahl, DRY);
    g.ball(0.15, 1.55, 2.69, 1.35, C.rot, DRY, 8);
    // Teesieb: Der Sand hat gelegentlich eine Muschel dabei.
    g.at(2.1, 7.62, 2.6, 0.7, () => {
      spin(g, [[1.18, -0.02], [1.28, 0.06], [1.18, 0.14], [1.08, 0.06], [1.18, -0.02]], C.stahl, { seg: 22, soft: true, snow: 0.2 });
      for (let i = -3; i <= 3; i++) for (const w of [0, Math.PI / 2]) {
        const q = i * 0.31, h = Math.sqrt(1.16 ** 2 - q * q), p = steps(6, -h, h).map((x): V3 => { const y = -0.62 * Math.sqrt(Math.max(0, 1 - (x * x + q * q) / 1.36)); return w ? [q, y, x] : [x, y, q]; });
        pipe(g, p, 0.016, C.stahl, { seg: 3, snow: 0 });
      }
      g.beam([1.2, 0.06, 0], [3.3, 0.22, 0], 0.09, C.holz, DRY);
      g.at(-0.2, -0.45, 0.1, 0.5, () => { for (let i = 0; i < 5; i++) g.ball(0.16, (i - 2) * 0.07, 0, Math.abs(i - 2) * -0.03, i % 2 ? 0xf2d8c4 : 0xe4b7a0, { snow: 0, sx: 0.5, sy: 0.5, sz: 1.2, ry: (i - 2) * 0.32 }, 7); });
    });
    // Leiter und Podest zum Hineinschauen
    g.box(1.8, 0.12, 1.3, -1.6, 5.8, 5, C.holz, { snow: 0.5 });
    for (const x of [-2.4, -0.8]) for (const z of [4.45, 5.55]) g.beam([x, 0, z], [x, 5.8, z], 0.07, C.holzDunkel, DRY);
    for (const x of [-2.45, -0.75]) pin(g, x, 5.9, 5.6, 0.95, C.creme), pin(g, x, 5.9, 4.9, 0.95, C.rot);
    for (const s of [-0.3, 0.3]) g.beam([-0.1 + s * 0.02, 0, 5.4 + s], [-0.65, 5.95, 5 + s], 0.05, C.holz, DRY);
    for (let i = 1; i < 14; i++) { const t = i / 14.3; g.beam([lerp(-0.1, -0.65, t), t * 5.95, 5.1 - 0.4 * t], [lerp(-0.1, -0.65, t), t * 5.95, 5.7 - 0.4 * t], 0.035, C.holz, DRY); }
    // Verschütteter Sand mit Schippe und einem Sandkuchen, den niemand gebacken haben will
    spin(g, [[1.5, 0.01], [0.9, 0.16], [0.3, 0.36], [0, 0.4]], C.sand, { at: [5.6, 0, 0.6], seg: 12, soft: true, snow: 0.15 });
    g.beam([5.7, 0.3, 0.6], [6.5, 1.5, 1.1], 0.05, C.holz, DRY);
    g.box(0.5, 0.08, 0.6, 5.55, 0.18, 0.45, C.rot, { snow: 0, ry: 0.9, rx: 0.8 });
    spin(g, [[0.34, 0], [0.27, 0.3], [0, 0.3]], C.sand, { at: [1.5, 0, 4], seg: 10, snow: 0 });
    put(g, flat(star(0.16)), 1.5, 0.312, 4, 0xc4a570, { rx: -Math.PI / 2, snow: 0 });
  },
  parts: [
    { name: 'sand', at: [0, APEX, 0], draw: (g) => { g.snow = 0.12; const top = MOUTH - APEX; spin(g, [[4.36, top - 0.12], [3.6, top + 0.22], [2.2, top + 0.85], [0.9, top + 1.4], [0, top + 1.55]], 0, { seg: 32, soft: true, shade: (a, y, r) => mix(C.sand, 0xcfb27c, noise2(Math.sin(a) * r * 1.7 + 9, Math.cos(a) * r * 1.7 + y) * 0.8) }); } },
    {
      name: 'wagen', at: [0, 0, 0],
      draw: (g) => {
        g.snow = 0;
        g.box(1.5, 0.16, 1.1, 0, 0.62, 0, C.holzDunkel);
        for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) { g.cyl(0.3, 0.3, 0.1, x, 0.49, s * 0.62, C.eisen, { rx: Math.PI / 2 }, 12); g.cyl(0.1, 0.1, 0.14, x, 0.47, s * 0.62, C.messing, { rx: Math.PI / 2 }, 7); }
        // Fingerhut, mit der Öffnung nach oben
        spin(g, [[0.52, 0.78], [0.62, 0.86], [0.8, TRACK], [0.88, TRACK + 0.05], [0.88, TRACK + 0.16], [0.74, TRACK + 0.14], [0.6, 0.95], [0, 0.95]], 0xc3cace, { seg: 20, glow: -0.02 });
        for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) { const a = ((i + (j % 2) / 2) / 14) * TAU, y = 1 + j * 0.22, r = lerp(0.62, 0.8, (y - 0.86) / 1.04) + 0.006, [x, , z] = polar(r, 0, a); put(g, flat(circle(0.055, 0, 0, 6)), x, y, z, 0x7d878d, { ry: a, rx: 0.17 }); }
        for (const s of [-1, 1]) g.beam([s * 0.82, 0.7, 0], [s * 1.05, 0.7, 0], 0.05, C.stahl);
      },
    },
    { name: 'sandfuhre', at: [0, TRACK, 0], draw: (g) => { g.snow = 0; spin(g, [[0.78, 0], [0.4, 0.24], [0, 0.34]], C.sand, { seg: 14, soft: true }); } },
    { name: 'glasfuhre', at: [0, TRACK, 0], draw: (g) => { g.snow = 0; spin(g, [[0.78, 0.02], [0.45, 0.05], [0, 0.06]], 0, { seg: 16, soft: true, glow: -1.1, shade: (_a, _y, r) => mix(0xffb458, 0xf0641e, r / 0.78) }); } },
  ],
  pose: ({ sand, fahrt, ladung }) => {
    const s = lerp(0.36, 1, Math.cbrt(clamp(sand))), x = -HAUL * clamp(fahrt);
    return { sand: { sx: s, sy: s, sz: s, show: sand > 0.01 }, wagen: { x }, sandfuhre: { x, show: ladung === 'sand' }, glasfuhre: { x, show: ladung === 'glas' } };
  },
  lamps: [{ x: -1.6, y: 6.6, z: 5, r: 7, color: C.warm, power: 0.5 }],
  windows: [], signs: [], smokes: [],
};

/* ---------------------------------------------------------- Aschelager */
/** Kehrblech als Aschelager. Von hier geht Asche auf die Straßen, wenn das Salz fehlt. */
export const aschelager: Model<{ readonly asche: number }> = {
  name: 'Aschelager',
  area: { x0: -3.4, x1: 3.4, z0: -4.6, z1: 3.2, top: 5.6 },
  base: (g) => {
    const w = (z: number) => lerp(2.3, 3, (z + 2.6) / 5.4);
    // Boden, Rückwand, schräge Wangen
    grid(g, [-1, 1], [2.8, -2.6], (u, z) => [u * w(z), 0.12 + (z < 0 ? 0.1 : 0), z], C.petrol, { snow: 0.3 });
    grid(g, [-1, 1], [0.02, 0.12], (u, y) => [u * 3, y, 2.8], C.creme, DRY);
    for (const s of [-1, 1]) {
      put(g, plate([[0, 0], [5.4, 0], [5.4, 0.35], [0, 1.9]].map(([a, b]): P2 => [a!, b!]), 0.14), s * w(-2.6) - 0.07, 0, -2.6, C.petrol, { ry: -Math.PI / 2 + s * 0.13, snow: 0.4 });
    }
    g.box(4.7, 1.95, 0.16, 0, 0, -2.6, C.petrol, { snow: 0.5 });
    pipe(g, route([[0, 1.7, -2.6], [0, 2.4, -3.5], [0, 3.5, -4.3]], 0.6, 1), 0.3, C.petrol, { seg: 9, caps: true, snow: 0.4 });
    // Handfeger lehnt daneben
    g.at(2.6, 0, -3.1, -0.5, () => {
      g.box(0.8, 3, 0.42, 0, 1.5, 0, C.rot, { rx: -0.16, snow: 0.2 });
      g.beam([0, 4.4, -0.45], [0, 5.5, -0.62], 0.2, C.rot, { snow: 0.2 });
      for (let i = 0; i < 24; i++) g.box(0.74 - (i % 2) * 0.05, 0.13, 0.86 + ((i * 7) % 5) * 0.035, 0, 1.58 + i * 0.118, 0.54 - i * 0.019, [0xd8b878, 0xb8934f, 0xe0c48a][(i * 2) % 3]!, { rx: -0.16, snow: 0 });
    });
  },
  detail: (g) => {
    for (const [x, z] of [[-2.2, 3.6], [-1.5, 3.9]] as const) { spin(g, [[0.28, 0], [0.38, 0.6], [0.34, 0.6], [0.32, 0.5], [0, 0.52]], C.email, { at: [x, 0, z - 0.6], seg: 12, snow: 0 }); g.cone(0.31, 0.2, x, 0.5, z - 0.6, C.asche, DRY, 10); loop(g, 0.35, 0.02, x, 0.6, z - 0.6, C.eisen); }
    // Rußige Fußspuren, die höflich um den Schnee herumführen
    for (let i = 0; i < 12; i++) g.at(-0.4 + i * 0.32, 0.03, 3.3 + Math.sin(i * 0.5) * 0.5, 1.2, () => put(g, flat(circle(0.09, i % 2 ? 0.1 : -0.1, 0, 8)), 0, 0, 0, C.russ, { rx: -Math.PI / 2, sy: 1.6, snow: 0 }));
    g.beam([-1.2, 0.4, 0.4], [-2.2, 1.9, 0.9], 0.05, C.holz, DRY);
    g.box(0.5, 0.06, 0.6, -1.05, 0.3, 0.32, C.stahl, { snow: 0, rx: 0.6, ry: 1 });
    sparrow(g, 0.6, 1.95, -2.6, 0.3);
  },
  parts: [{ name: 'asche', at: [0, 0.2, -0.9], draw: (g) => { g.snow = 0.25; spin(g, [[2.1, 0], [1.6, 0.4], [0.9, 0.95], [0.35, 1.35], [0, 1.42]], 0, { seg: 18, soft: true, wave: (a) => 1 + 0.07 * Math.sin(a * 3) + 0.05 * Math.sin(a * 5 + 1), shade: (a, y) => mix(C.asche, 0x5f5a59, noise2(a * 4, y * 4)) }); } }],
  pose: ({ asche }) => { const s = lerp(0.3, 1, Math.cbrt(clamp(asche))); return { asche: { sx: s, sy: s, sz: s } }; },
  lamps: [], windows: [], signs: [], smokes: [],
};

/* --------------------------------------------------- Sicherungskasten */
/** Streichholzschachtel auf einem Pfosten, darin die Sicherungen: drei Reißzwecken. Das Feuer braucht sie nicht, die Lampen schon. */
export const sicherung: Model = {
  name: 'Sicherungskasten',
  area: { x0: -0.6, x1: 0.6, z0: -0.3, z1: 0.4, top: 1.7 },
  base: (g) => {
    g.box(0.16, 0.75, 0.16, 0, -0.05, -0.05, C.holzDunkel, DRY);
    g.box(1, 0.75, 0.3, 0, 0.6, 0, 0x3f78b8, DRY);
    g.box(0.8, 0.55, 0.04, 0, 0.7, 0.16, C.creme, DRY);
    for (const [x, c] of [[-0.24, C.rot], [0, C.petrol], [0.24, C.rot]] as const) g.cyl(0.09, 0.09, 0.06, x, 0.96, 0.2, c, { snow: 0, rx: Math.PI / 2 }, 7);
    g.box(1.2, 0.08, 0.5, 0, 1.36, 0.03, C.ziegel, { snow: 1 });
  },
  detail: () => {}, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [],
};

/* -------------------------------------------------------- Werkzeugwand */
/** Jedes Werkzeug hat seinen gemalten Umriss. Einer ist besonders groß und leer: das Ersatzteelicht. */
export const werkzeugwand: Model = {
  name: 'Werkzeugwand',
  area: { x0: -4.2, x1: 6.1, z0: -1.1, z1: 1.7, top: 5.2 },
  base: (g) => {
    for (const s of [-1, 1]) g.box(0.3, 4.6, 0.3, s * 3.6, -0.1, 0, C.holzDunkel, DRY);
    g.box(7, 3.3, 0.16, 0, 0.75, 0, C.holz, DRY);
    g.box(8, 0.14, 1.7, 0, 4.35, 0.35, C.ziegel, { rx: 0.2 });
  },
  detail: (g) => {
    for (const y of [1.55, 2.4, 3.2]) g.box(6.9, 0.03, 0.02, 0, y, 0.085, C.holzDunkel, DRY);
    const hang = (p: readonly P2[], x: number, y: number, color: number, there = true, d = 0.12) => { put(g, flat(p.map(([a, b]): P2 => [a * 1.12, b * 1.06])), x, y, 0.1, C.creme, DRY); if (there) put(g, plate(p, d), x, y, 0.14, color, DRY); };
    // Umriss des Teelichts mit Flamme. Niemand fragt laut.
    const flame: P2[] = [[0, 0.95], [-0.2, 0.5], [-0.24, 0.25], [0, 0.05], [0.24, 0.25], [0.2, 0.5]];
    hang([[-1.05, -0.75], [1.05, -0.75], [1.15, 0.05], [0.08, 0.05], [-0.08, 0.05], [-1.15, 0.05]], -1.9, 2.35, 0, false);
    put(g, flat(flame), -1.9, 2.42, 0.105, C.creme, DRY);
    for (const s of [-1, 1]) g.beam([-1.9 + s * 0.9, 1.5, 0.1], [-1.9 + s * 0.9, 1.5, 0.5], 0.04, C.eisen, DRY);
    // Schürhaken, Zange, Hammer, Kelle: vollzählig
    hang([[-0.05, -1.1], [0.05, -1.1], [0.05, 0.9], [-0.05, 0.9]], 0.1, 2.3, C.eisen);
    loop(g, 0.16, 0.045, 0.1, 3.35, 0.2, C.eisen);
    hang([[-0.07, -1], [0.07, -1], [0.07, 0.55], [0.5, 0.55], [0.5, 0.95], [-0.5, 0.95], [-0.5, 0.55], [-0.07, 0.55]], 0.95, 2.3, 0x6d767c);
    hang([[-0.3, -1], [-0.18, -1], [0.02, 0.05], [0.2, 0.9], [0.06, 0.9], [-0.06, 0.25], [-0.2, 0.9], [-0.32, 0.9], [-0.1, 0.05]], 1.95, 2.3, C.eisen);
    hang([[-0.05, -0.2], [0.05, -0.2], [0.05, 0.95], [-0.05, 0.95]], 2.75, 2.4, C.holzDunkel);
    put(g, plate(circle(0.32, 2.75, 1.95), 0.16), 0, 0, 0.144, C.messing, DRY);
    // Fensterbrett mit Kerzenstummel und Streichholz, darunter Kisten
    g.box(3, 0.1, 0.6, 1.6, 0.98, 0.35, C.holzDunkel, DRY);
    g.cyl(0.16, 0.18, 0.22, 0.6, 1.08, 0.4, C.wachs, DRY, 9);
    mug(g, 1.5, 1.08, 0.4, C.rot);
    g.box(0.5, 0.3, 0.34, 2.3, 1.08, 0.4, 0x3f78b8, { snow: 0, ry: 0.2 });
    for (const [x, c] of [[-2.6, C.holz], [-1.5, C.balken]] as const) g.box(0.95, 0.7, 0.8, x, 0, 0.75, c, { ry: x * 0.06 });
    for (let i = 0; i < 9; i++) icicle(g, -3.7 + i * 0.92, 4.2, 1.14, 0.16 + ((i * 5) % 4) * 0.08);
    // Der Schneemann wärmt sich grundsätzlich von weitem.
    g.at(5.4, 0, 1, -0.5, () => {
      g.ball(0.42, 0, 0.32, 0, 0xeaf0f8, {}, 11); g.ball(0.3, 0, 0.86, 0, 0xeaf0f8, {}, 10); g.ball(0.22, 0, 1.28, 0, 0xeaf0f8, {}, 10);
      g.cone(0.04, 0.24, 0, 1.18, 0.28, 0xe07a2a, { snow: 0, rx: Math.PI / 2 }, 6);
      for (const s of [-1, 1]) g.ball(0.028, s * 0.08, 1.34, 0.19, C.tinte, DRY, 5), g.beam([s * 0.26, 0.92, 0], [s * 0.6, 1.15, 0.16], 0.02, C.balken, DRY);
      g.torus(0.2, 0.05, 0, 1.08, 0, C.petrol, { snow: 0, rx: Math.PI / 2 });
      arc(g, 0, 0.34, 1.46, 1.49, 0, TAU, 0xe0b060, { seg: 14, snow: 0.2 });
      g.cyl(0.17, 0.19, 0.16, 0, 1.49, 0, 0xe0b060, { snow: 0.3 }, 12);
    });
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 1, y: 3.8, z: 1.4, r: 5, color: C.warm, power: 0.6 }], windows: [], signs: [], smokes: [],
};
