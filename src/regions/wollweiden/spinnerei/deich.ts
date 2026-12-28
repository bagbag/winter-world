import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, WOLLE, ball, band, button, cut, hank, knit, lamp, model, motif, needle, plate, rnd, sag, spool, strand, tag, turn, wood, type Masche, type Model, type P2, type Part, type V3 } from './kit.ts';
import { COLS, WIDE } from './schal.ts';

/* ---------------------------------------------------------- Bank am Deich */
/** Sitzfläche 0,5 hoch, Blick nach +z. Mutter Masche sitzt bei x = −0,35, der Schal beginnt vor ihren Knien. */
export const LAP: V3 = [-0.35, 0.72, 0.5];
export const bank = model({
  name: 'bank', area: { x0: -2.5, x1: 2.4, z0: -0.7, z1: 1.2, top: 2.9 },
  base: (g) => {
    for (const x of [-0.95, 0.95]) spool(g, 0.3, 0.42, x, 0, 0, C.petrol, { seg: 14, fine: true, snow: 0.3 });
    for (let i = 0; i < 4; i++) g.box(2.5, 0.07, 0.16, 0, 0.42, -0.26 + i * 0.18, wood(i), { snow: 0.45 });
    // Lehne: vier Nadeln, drei Latten
    for (const x of [-1.1, 1.1]) needle(g, [x, 0.3, -0.3], [x * 1.06, 1.42, -0.52], 0.05, C.stahl, C.ziegel);
    for (let i = 0; i < 3; i++) g.box(2.3, 0.15, 0.06, 0, 0.62 + i * 0.22, -0.39 - i * 0.043, wood(i + 5), { rx: -0.19, snow: 0.3 });
    // Wolldecke über der rechten Hälfte
    knit(g, 9, 16, blanket, quilt, 'grund', { snow: 0.15 });
    // Hirtenstab aus Nadel mit Laterne
    strand(g, [[1.75, 0, -0.35], [1.75, 1.3, -0.35], [1.75, 2.3, -0.35], [1.9, 2.62, -0.32], [2.12, 2.5, -0.3], [2.13, 2.3, -0.3]], 0.05, C.stahl, { n: 18, seg: 7, snow: 0.2 });
    turn(g, [[0.17, 1.78], [0.19, 1.84], [0.16, 1.86]], 2.13, 0, -0.3, C.petrol, { seg: 10, snow: 0 });
    g.cyl(0.13, 0.13, 0.28, 2.13, 1.85, -0.3, C.warm, { snow: 0, glow: 2.4 }, 10);
    turn(g, [[0.21, 2.12], [0.08, 2.27], [0, 2.3]], 2.13, 0, -0.3, C.petrol, { seg: 10, snow: 0.5 });
  },
  detail: (g) => {
    knit(g, 9, 16, blanket, quilt, 'maschen', { snow: 0.15 });
    for (let i = 0; i < 12; i++) { const p = blanket((i + 0.5) / 12, 0); g.beam([p[0], p[1], p[2]], [p[0], p[1] - 0.12, p[2] + 0.02], 0.014, C.creme, DRY); }
    for (const x of [-1.05, 1.05]) for (let i = 0; i < 3; i++) g.ball(0.025, x, 0.71 + i * 0.22, -0.345 - i * 0.043, C.messing, DRY, 5);
    // Korb mit rotem Garn, das dritte Knäuel kommt vom Berg und endet hier
    turn(g, [[0.28, 0], [0.38, 0.36], [0.42, 0.4], [0.35, 0.36], [0.26, 0.1]], -1.6, 0, 0.25, C.holzHell, { seg: 16, snow: 0.2 });
    for (let i = 0; i < 5; i++) band(g, 0.3 + i * 0.022, 0.018, -1.6, 0.05 + i * 0.075, 0.25, i % 2 ? C.holz : C.holzHell, { seg: 14, snow: 0 });
    for (let i = 0; i < 4; i++) ball(g, 0.18, -1.6 + Math.cos(i * 2.1) * 0.15, 0.4 + (i === 3 ? 0.17 : 0), 0.25 + Math.sin(i * 2.1) * 0.15, i === 1 ? C.creme : WARE.band, 4, { snow: 0.1 });
    needle(g, [-1.6, 0.4, 0.2], [-1.2, 0.95, 0.0], 0.018, C.holzHell, C.petrol, DRY);
    strand(g, [[-1.45, 0.55, 0.3], [-1.1, 0.3, 0.55], [-0.8, 0.3, 0.6], [LAP[0] - 0.1, LAP[1], 0.42]], 0.018, WARE.band, { n: 14, seg: 4, snow: 0 });
    strand(g, [[-1.75, 0.5, 0.2], [-2.0, 0.38, 0.1], [-2.05, 0.05, 0.1], [-2.1, 0.03, -0.6]], 0.022, C.petrol, { n: 14, seg: 4, snow: 0 });
    tag(g, -2.02, 0.42, 0.13, 0.3);
    // Teetisch: Rolle, Knopf, Kanne im Strickwärmer
    spool(g, 0.2, 0.46, 1.55, 0, 0.45, C.senf, { seg: 12, snow: 0.2 });
    button(g, 0.34, 0.06, 1.55, 0.46, 0.45, C.creme, { snow: 0.1, thread: C.petrol });
    knit(g, 12, 5, (u, v) => { const a = u * Math.PI * 2, r = 0.15 * Math.sqrt(1 - v * v * 0.8); return [1.5 + Math.sin(a) * r, 0.53 + v * 0.24, 0.4 + Math.cos(a) * r]; }, (_, r) => (r % 2 ? C.ziegel : C.creme), 'grund', DRY);
    g.ball(0.05, 1.5, 0.8, 0.4, C.ziegel, DRY, 7);
    g.beam([1.36, 0.6, 0.44], [1.24, 0.7, 0.5], 0.025, C.stahl, DRY);
    g.cyl(0.05, 0.04, 0.09, 1.7, 0.53, 0.56, C.creme, DRY, 8);
    // Zählbrett: Zeit in Reihen
    g.box(0.05, 0.85, 0.05, -2.0, 0, -0.45, C.balken, DRY);
    g.box(0.74, 0.44, 0.04, -2.0, 0.72, -0.42, C.balken, { snow: 0.4 });
    for (const y of [1.98]) band(g, 0.14, 0.018, 2.13, y, -0.3, C.petrol, { seg: 10, snow: 0 });
  },
  parts: [{ name: 'strickzeug', at: [LAP[0], 0.5, 0.02], draw: (g) => {
    knit(g, 6, 4, (u, v) => [-0.28 + u * 0.55, 0.045 + Math.sin(v * 3) * 0.02, 0.3 - v * 0.42], () => WARE.band, 'grund', DRY);
    knit(g, 6, 4, (u, v) => [-0.28 + u * 0.55, 0.05 + Math.sin(v * 3) * 0.02, 0.3 - v * 0.42], () => WARE.band, 'maschen', DRY);
    needle(g, [-0.42, 0.05, -0.17], [0.42, 0.09, -0.06], 0.02, C.stahl, C.petrol, DRY);
    needle(g, [0.4, 0.05, -0.2], [-0.42, 0.1, 0.02], 0.02, C.stahl, C.petrol, DRY);
  } }, { name: 'nadeln', at: [LAP[0], LAP[1], 0.3], draw: (g) => {
    // In Masches Händen: zwei Nadeln, dazwischen die letzte Reihe des Schals
    for (const s of [-1, 1]) needle(g, [s * 0.13, -0.03, -0.05], [-s * 0.09, 0.07, 0.02], 0.009, C.stahl, C.petrol, DRY);
    knit(g, 5, 4, (u, v) => [(u - 0.5) * (0.18 + v * 0.3), 0.02 - v * 0.02, v * 0.22], () => WARE.band, 'grund', DRY);
  } }],
  pose: (s) => ({ strickzeug: { show: !s.da }, nadeln: { show: s.da, rx: Math.sin(s.t * 5.2) * 0.07, rz: Math.sin(s.t * 2.6) * 0.05 } }),
  lamps: [lamp(1.6, 2, 0.3, 5.5, 0.75)],
  signs: [plate('Komme gleich.\nNoch 12 Reihen.', -2.0, 0.94, -0.395, 0, 0.68, 0.36, { bg: '#33403a', fg: '#f3e8d0', px: 240 })],
});
const quilt = motif(['cccccc', 's..s..', '.ss.ss', 's..s..', 'cccccc', '......', '..w...', '.www..', '..w...', '......'], { c: C.creme, s: C.senf, w: C.creme }, C.pflaume);
/** Decke: hängt vorn über die Sitzkante, läuft über Sitz und Lehne nach hinten */
function blanket(u: number, v: number): V3 {
  const P: readonly (readonly [number, number])[] = [[0.24, 0.42], [0.525, 0.38], [0.52, -0.22], [0.66, -0.35], [1.17, -0.44], [1.18, -0.56], [0.75, -0.52]];
  const len = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1]![0], p[1] - P[i - 1]![1]) : 0)), all = len.reduce((a, b) => a + b, 0);
  let s = v * all, i = 1;
  while (i < P.length - 1 && s > len[i]!) s -= len[i++]!;
  const t = s / len[i]!, a = P[i - 1]!, b = P[i]!;
  return [0.2 + u * 0.88, a[0] + (b[0] - a[0]) * t + 0.012, a[1] + (b[1] - a[1]) * t];
}

/* -------------------------------------------------------------- Trockenleinen */
type Item = (g: Geo, x: number, y: number, i: number) => void;
const mirror = (p: readonly P2[]): P2[] => [...p, ...p.toReversed().map(([x, y]) => [-x, y] as const)];
const SWEATER = mirror([[0.13, 0], [0.3, -0.04], [0.66, -0.4], [0.52, -0.56], [0.32, -0.36], [0.32, -0.9]]);
const PANTS = mirror([[0.3, 0], [0.36, -1.15], [0.12, -1.15], [0.03, -0.42]]);
const SOCK: readonly P2[] = [[-0.12, 0], [0.12, 0], [0.12, -0.62], [0.4, -0.72], [0.42, -0.9], [0.3, -0.96], [-0.06, -0.94], [-0.14, -0.78]];
const pegs = (g: Geo, x: number, y: number, w: number): void => { for (const s of w ? [-w, w] : [0]) g.box(0.05, 0.17, 0.09, x + s, y - 0.1, 0, C.holzHell, DRY); };
const skein: Item = (g, x, y, i) => { const c = WOLLE[(i * 3) % 8]!; hank(g, x, y + 0.04, 0, c, 1.25 + rnd(i) * 0.2); hank(g, x, y + 0.04, 0, c, 1.25 + rnd(i) * 0.2, 'maschen'); };
const sweater: Item = (g, x, y) => {
  cut(g, 'pullover', SWEATER, 0.09, x, y, 0, C.petrol, { snow: 0.3 });
  for (const s of [-1, 1]) { g.box(0.66, 0.09, 0.1, x, y - 0.52, 0, C.creme, DRY); g.box(0.66, 0.07, 0.11, x, y - 0.9, 0, C.creme, DRY); for (let i = 0; i < 4; i++) g.box(0.06, 0.06, 0.11, x - 0.24 + i * 0.16, y - 0.7, 0, C.senf, DRY); g.box(0.2, 0.06, 0.1, x + s * 0.57, y - 0.5, 0, C.creme, { snow: 0, rz: s * -0.86 }); }
  pegs(g, x, y, 0.2);
};
/** Vier Beine, ein Bommel: gehört keinem Menschen */
const sheepwear: Item = (g, x, y) => {
  g.box(0.95, 0.52, 0.12, x, y - 0.58, 0, C.senf, { snow: 0.2 });
  for (const k of [-0.36, -0.14, 0.14, 0.36]) { g.box(0.14, 0.3, 0.11, x + k, y - 0.86, 0, C.senf, DRY); g.box(0.16, 0.07, 0.13, x + k, y - 0.88, 0, C.creme, DRY); }
  g.box(0.24, 0.3, 0.11, x + 0.5, y - 0.38, 0, C.senf, { snow: 0.2, rz: -0.5 });
  for (const h of [0.2, 0.34]) g.box(0.96, 0.05, 0.13, x, y - 0.55 + h - 0.3, 0, C.ziegel, DRY);
  g.ball(0.1, x - 0.52, y - 0.2, 0, C.creme, DRY, 8);
  pegs(g, x, y + 0.01, 0.3);
};
const sock = (c: number, long: number): Item => (g, x, y) => { g.at(x, y, 0, 0, () => { cut(g, `socke${long}`, SOCK.map(([a, b]) => [a, b > -0.7 && b < 0 ? b * long : b < 0 ? b - 0.62 * (long - 1) : b] as const), 0.08, 0, 0, 0, c, { snow: 0.2 }); for (const k of [0.1, 0.24]) g.box(0.25, 0.06, 0.09, 0, -k - 0.03, 0, C.creme, DRY); }); pegs(g, x, y, 0); };
const pants: Item = (g, x, y) => { cut(g, 'hose', PANTS, 0.09, x, y, 0, C.rosa, { snow: 0.2 }); g.box(0.62, 0.1, 0.1, x, y - 0.1, 0, C.creme, DRY); for (const s of [-1, 1]) g.box(0.26, 0.08, 0.1, x + s * 0.24, y - 1.15, 0, C.creme, DRY); g.box(0.18, 0.18, 0.1, x + 0.17, y - 0.62, 0, C.himmel, { snow: 0, rz: 0.3 }); pegs(g, x, y, 0.24); };

const POST = 3.4, TOP = 2.55, DROP = 0.22;
function leine(name: string, items: readonly Item[]): Model<Masche> {
  const half = POST;
  const parts: readonly Part[] = [{ name: 'leine', at: [0, TOP, 0], draw: (g) => {
    strand(g, sag([-half, 0, 0], [half, 0, 0], DROP, 8), 0.022, C.creme, { n: 16, seg: 4, snow: 0.2 });
    items.forEach((f, i) => { const x = -half + 0.72 + (i * (2 * half - 1.44)) / (items.length - 1), t = (x + half) / (2 * half); f(g, x, -DROP * 4 * t * (1 - t), i); });
  } }];
  return model({
    name, area: { x0: -half - 0.9, x1: half + 0.9, z0: -1.3, z1: 1.6, top: 3.4 },
    base: (g) => {
      for (const s of [-1, 1]) {
        for (const k of [-1, 1]) needle(g, [s * (half + 0.1), 0, k * 0.8], [s * half, TOP + 0.55, -k * 0.17], 0.055, k > 0 ? C.holzHell : C.holz, k > 0 ? C.ziegel : C.petrol);
        band(g, 0.13, 0.05, s * half, TOP + 0.02, 0, C.creme, { snow: 0, seg: 10, rx: Math.PI / 2 });
        g.beam([s * half, TOP, 0], [s * (half + 0.8), 0.05, 0], 0.02, C.creme, DRY);
        g.box(0.09, 0.22, 0.09, s * (half + 0.8), 0, 0, C.balken);
      }
    },
    detail: (g) => {
      // Wäschekorb und was heruntergetropft ist
      turn(g, [[0.36, 0], [0.48, 0.34], [0.52, 0.38], [0.44, 0.34], [0.34, 0.08]], half - 1.3, 0, 0.95, C.holzHell, { seg: 16, snow: 0.2 });
      for (let i = 0; i < 4; i++) g.ball(0.2, half - 1.3 + Math.cos(i * 1.7) * 0.18, 0.32, 0.95 + Math.sin(i * 1.7) * 0.18, WOLLE[(i * 3 + 2) % 8]!, { sy: 0.6, snow: 0.1 }, 8);
      if (items[0] === skein) items.forEach((_, i) => { for (let k = 0; k < 3; k++) g.cyl(0.06 + rnd(i, k) * 0.1, 0.06 + rnd(i, k) * 0.1, 0.012, -half + 0.6 + i * ((2 * half - 1.44) / (items.length - 1)) + rnd(k, i) * 0.35, 0.002, (rnd(i, k + 5) - 0.5) * 0.7, WOLLE[(i * 3) % 8]!, DRY, 8); });
    },
    parts,
    pose: (s) => ({ leine: { rx: 0.1 * s.wind + Math.sin(s.t * 1.7) * (0.03 + 0.3 * s.wind) + Math.sin(s.t * 2.9 + 1) * 0.1 * s.wind } }),
  });
}
export const garnleine = leine('garnleine', [skein, skein, skein, skein, skein, skein, skein, skein]);
export const waescheleine = leine('wäscheleine', [sock(WARE.band, 1), sweater, sock(C.moos, 1.5), sheepwear, pants, sock(C.himmel, 1), sock(C.pflaume, 1)]);

/* ------------------------------------------------------------------ Schal */
/** Fertiger Schal, zusammengelegt für den Güterwagen: 1,1 × 2,6, sieben Lagen */
export const schalstapel = model({
  name: 'schalstapel', area: { x0: -0.8, x1: 0.8, z0: -1.4, z1: 1.8, top: 1.3 },
  base: (g) => pile(g, 'grund'),
  detail: (g) => {
    pile(g, 'maschen');
    for (let i = 0; i < 10; i++) strand(g, [[-0.48 + i * 0.107, 1.06, 1.15], [-0.48 + i * 0.107, 0.98, 1.36], [-0.48 + i * 0.107 + rnd(i) * 0.06, 0.72, 1.42]], 0.032, i % 2 ? C.creme : WARE.band, { n: 6, seg: 4, snow: 0.1 });
    for (const [a, b] of [[1.24, 0.03], [0.03, 2.6]] as const) g.box(a, 0.03, b, 0, 1.1, 0, C.holzHell, DRY);
    tag(g, 0.3, 1.1, 1.4, 0.1);
  },
});
function pile(g: Geo, layer: 'grund' | 'maschen'): void {
  const n = 7, h = 0.155;
  for (let i = 0; i < n; i++) g.box(WIDE * 2 - 0.02, h - 0.045, 2.36, 0, i * h + 0.01, 0, i % 2 ? 0x9c2320 : WARE.band, DRY);
  // Bögen an den Enden, oben die Schauseite
  for (let i = 0; i < n - 1; i++) { const s = i % 2 ? 1 : -1; knit(g, COLS, 4, (u, v) => { const a = (v - 0.5) * Math.PI; return [(s > 0 ? u - 0.5 : 0.5 - u) * WIDE * 2, (i + 1) * h - 0.02 + Math.sin(a) * h * 0.95, s * (1.17 + Math.cos(a) * 0.12)]; }, (_, r) => (r > 1 && i % 3 === 0 ? C.creme : WARE.band), layer, DRY); }
  knit(g, COLS, 9, (u, v) => [(u - 0.5) * WIDE * 2, n * h - 0.02, 1.18 - v * 2.36], (_, r) => (r > 5 && r < 8 ? C.creme : WARE.band), layer, { snow: 0.05 });
}
