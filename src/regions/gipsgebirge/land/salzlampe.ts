import * as THREE from 'three';
import { spline, type XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, dot, jit, patch, sheet, slab, turn, wire, type Model, type P2, type V3 } from '../salzstollen/kit.ts';

/** Der Einfall dieser Region: Ein Gipfel ist eine Salzlampe. Kabel, Schalter und Stecker gehören dazu, alle in Berggröße. */
export const GLUT = 0xf58a6e;
const KABEL = 0x27474f, NICHTS = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const;
const UM = 9, H = 17.5;
/** Umriss eines Salzbrockens als Gipfel: unten bauchig, oben spitz. Wenige große Bruchflächen, sonst sieht er aus wie zerknülltes Papier. */
const BAUCH = [6.8, 7.3, 6.5, 5.5, 3.9, 2.1, 0] as const, HOCH = BAUCH.length - 1;
const haut = (i: number, j: number, r: number, h: number): V3 => {
  const n = (i % UM) + j * UM, a = ((i % UM) / UM + (i === UM ? 1 : 0)) * Math.PI * 2 + (j % 2) * 0.35 + (jit(n, 4) - 0.5) * 0.3, k = (BAUCH[j]! / 7.3) * (0.84 + 0.3 * jit(n, 6)), v = j / HOCH;
  return [Math.sin(a) * k * r + v * v * 0.12 * r, (v + (j && j < HOCH ? (jit(n, 8) - 0.5) * 0.09 : 0)) * h, Math.cos(a) * k * r];
};
/** Leuchtet nachts mit dem Strom der Region. Unten sitzt die Birne: Dort ist das Salz hell und warm, zur Spitze hin tief rosa. */
export function brocken(g: Geo, r: number, h: number, glow: number): void {
  const unten = new THREE.Color(0xffa468), oben = new THREE.Color(0xd2486a);
  for (let j = 0; j < HOCH; j++) {
    const v = j / (HOCH - 1);
    sheet(g, UM, 1, (u, q) => haut(Math.round(u * UM), j + Math.round(q), r, h), unten.clone().lerp(oben, v ** 0.8).getHex(), { flat: true, snow: 0, glow: glow * (1 - 0.62 * v), tint: (u, q) => 0.62 + 0.62 * jit(Math.round(u * UM) * 2 + (q > 0 ? 1 : 0) + j * 31, 2) });
  }
}

export const salzlampe: Model = {
  ...NICHTS, name: 'Salzlampe', area: { x0: -7.4, x1: 7.4, z0: -7.4, z1: 7.4, top: H + 3 },
  base: (g) => {
    // Holzfuß wie bei jeder Salzlampe
    turn(g, [[7.2, -6], [7.8, 0.6], [7.8, 2.2], [7.3, 2.9], [0, 2.9]], 0, 0, 0, C.holzDunkel, { seg: 28, snow: 0.25, stuff: 'holz' });
    g.at(0, 1.6, 0, 0.4, () => brocken(g, 7.2, H, 0.75));
    // Zwei kleine Kristalle, die unterwegs angewachsen sind
    g.at(5.7, 2.6, 3.4, 1.2, () => brocken(g, 1.7, 5.4, 0.6));
    g.at(-5.2, 2.6, 4.2, 2.6, () => brocken(g, 1.3, 3.8, 0.6));
  },
  detail: (g) => {
    // Salzkrümel auf dem Fuß
    for (let i = 0; i < 26; i++) { const a = jit(i, 11) * 6.28, d = 7 + jit(i, 12) * 0.5, k = 0.1 + jit(i, 13) * 0.16; g.box(k * 1.4, k, k, Math.sin(a) * d, 2.86, Math.cos(a) * d, C.salzHell, { ...DRY, ry: i }); }
  },
  lamps: [{ x: 0, y: 6, z: 5, r: 22, color: 0xff8f6a, power: 0.85 }, { x: 2, y: 2, z: 20, r: 20, color: 0xff8f6a, power: 0.5 }],
};

/* ------------------------------------------------------- Kabel */
export function kabel(g: Geo, p: readonly XZ[], boden: (x: number, z: number) => number): void {
  const l = spline(p, false, 6), at = ([x, z]: XZ): V3 => [x, boden(x, z) + 0.22, z];
  // Jedes Stück reicht etwas über sein Ende hinaus, sonst klaffen an den Biegungen helle Fugen.
  for (let i = 1; i < l.length; i++) { const a = at(l[i - 1]!), b = at(l[i]!), k = 0.14 / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), vor = (p: V3, q: V3): V3 => [q[0] + (q[0] - p[0]) * k, q[1] + (q[1] - p[1]) * k, q[2] + (q[2] - p[2]) * k]; wire(g, vor(b, a), vor(a, b), 0.34, KABEL, { snow: 0 }); }
}
/** Nagelschelle: So hält ein Kabel an einer Wand, und eine Wand ist es ja. */
export const schelle = (g: Geo): void => {
  turn(g, [[0.5, -0.3], [0.62, 0], [0.5, 0.3]], 0, 0.1, 0, 0xf4f1ea, { seg: 12, rx: Math.PI / 2, snow: 0.2 });
  g.box(0.5, 0.5, 0.6, 0.72, -0.1, 0, 0xf4f1ea, { snow: 0.2 });
  g.cyl(0.24, 0.24, 0.1, 0.78, 0.42, 0, C.chrom, DRY, 8);
};

/* ----------------------------------------------------- Steckdose */
const rund = (w: number, h: number, r: number): P2[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], q) => Array.from({ length: 5 }, (_, i): P2 => { const t = (q + i / 4) * (Math.PI / 2); return [a! * (w / 2 - r) + Math.cos(t) * r, b! * (h / 2 - r) + Math.sin(t) * r]; }));
const PLASTE = 0xf7f4ec, SCHATTEN = 0xd8d2c4, LOCH = 0x23262a, DY = 4;
export const steckdose: Model = {
  ...NICHTS, name: 'Steckdose', area: { x0: -5.7, x1: 5.7, z0: -4, z1: 1, top: 7.6 },
  base: (g) => {
    // Gipsrand: Die Dose wurde nachträglich eingesetzt, und nicht sehr ordentlich.
    const rand = Array.from({ length: 22 }, (_, i): P2 => { const a = (i / 22) * Math.PI * 2, k = 0.92 + 0.2 * jit(i, 3), e = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.6; return [e(Math.cos(a)) * 6.5 * k, e(Math.sin(a)) * 4.2 * k]; });
    slab(g, rand, 4.4, 0, 3.6, -2.5, C.gipsBruch, { snow: 0.5 });
    slab(g, rund(10.4, 5.6, 0.7), 0.5, 0, DY, 0, PLASTE, { snow: 0.3 });
    for (const x of [-2.55, 2.55]) {
      turn(g, [[2.1, 0], [2.1, 0.16], [1.8, 0.2], [1.72, 0.03], [0, 0.03]], x, DY, 0.224, SCHATTEN, { seg: 24, rx: Math.PI / 2, snow: 0 });
    }
    // Die linke Dose ist frei und schaut jeden an.
    for (const s of [-1, 1]) { dot(g, 0.27, -2.55 + s * 0.72, DY, 0.29, LOCH); g.box(0.4, 0.34, 0.2, -2.55, DY + (s > 0 ? 1.38 : -1.72), 0.2, C.messing, DRY); }
    // Der Stecker
    g.cyl(1.55, 1.7, 1.7, 2.55, DY - 0.85, 1.1, KABEL, { rx: Math.PI / 2, snow: 0.3 }, 16);
    turn(g, [[1.25, 0], [1.05, 0.5], [0.5, 0.9], [0.42, 1.5], [0, 1.5]], 2.55, DY, 1.9, KABEL, { seg: 14, rx: Math.PI / 2, snow: 0.2 });
    const p: V3[] = [[2.55, DY, 3.3], [2.7, DY - 0.35, 4], [2.9, DY - 1.4, 4.4], [3, 1.4, 4.4], [3, 0.3, 4]];
    for (let i = 1; i < p.length; i++) wire(g, p[i - 1]!, p[i]!, 0.36, KABEL, DRY);
  },
  detail: (g) => {
    for (const x of [-5.6, 5.4]) for (let i = 0; i < 4; i++) g.box(0.5 - i * 0.08, 0.3, 0.4, x + (jit(i, 21) - 0.5) * 2, 0, 0.8 + jit(i, 22), C.gipsBruch, { ry: i * 1.3, snow: 0.3 });
    // Mit Bleistift angezeichnet, wo sie hinsollte: etwas weiter links
    for (const [x, y, w, h] of [[-0.35, DY + 2.98, 10.4, 0.05], [-5.52, DY, 0.05, 5.6]] as const) patch(g, w, h, x, y, -0.27, 0x6b6f75);
  },
  signs: [{ text: 'Für den Berg', w: 2.6, h: 0.5, o: { bg: '#f7f4ec', fg: '#2c6670', px: 90 }, at: [2.55, DY + 2.42, 0.27], ry: 0 }],
};

/* ----------------------------------------------- Schnurschalter */
export type Schalterstand = { /** 0 aus … 1 an */ readonly an: number };
export const schalter: Model<Schalterstand> = {
  ...NICHTS, name: 'Schnurschalter', area: { x0: -4, x1: 4, z0: -1.7, z1: 1.7, top: 2.2 },
  base: (g) => {
    const p = rund(8, 3.4, 1.5);
    slab(g, p, 2.1, 0, 0.35, 0, PLASTE, { rx: -Math.PI / 2, snow: 0.2 });
    slab(g, rund(4.6, 2.3, 0.35), 0.16, 0, 1.42, 0, SCHATTEN, { rx: -Math.PI / 2, snow: 0 });
    for (const s of [-1, 1]) turn(g, [[0.62, 0], [0.62, 0.5], [0.42, 0.9], [0, 0.9]], s * 3.8, 0.4, 0, KABEL, { seg: 10, rz: -s * Math.PI / 2, snow: 0 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (const z of [-1, 1]) { dot(g, 0.2, s * 3, 1.41, z * 0.75, C.chrom, { rx: -Math.PI / 2 }, 8); patch(g, 0.3, 0.05, s * 3, 1.415, z * 0.75, LOCH, { rx: -Math.PI / 2, rz: s }); }
    // Trittspuren: Hier wird gesprungen.
    for (let i = 0; i < 10; i++) g.box(0.14, 0.03, 0.26, -2.4 + i * 0.5, -0.12, 2.3 + (i % 2) * 0.3, C.gipsSchatten, { ...DRY, ry: 0.4 * (jit(i) - 0.5) });
  },
  parts: [
    { name: 'wippe', at: [0, 1.46, 0], draw: (g) => {
      slab(g, [[-2.15, 0], [2.15, 0], [2.15, 0.34], [0, 0.62], [-2.15, 0.34]], 2, 0, 0, 0, C.faden, DRY);
      // I für an, O für aus
      g.box(0.16, 0.02, 0.8, 1.3, 0.47, 0, PLASTE, { ...DRY, rz: -0.13 });
      turn(g, [[0.42, 0], [0.42, 0.03], [0.28, 0.03]], -1.3, 0.45, 0, PLASTE, { seg: 14, rz: 0.13, snow: 0 });
    } },
    { name: 'licht', at: [0, 1.46, 0], draw: (g) => { g.ball(0.2, 0, 0.62, 0, 0xffb090, { glow: 2.6, snow: 0 }, 8); } },
  ],
  pose: ({ an }) => ({ wippe: { rz: 0.12 - 0.24 * an, y: 0.12 } }),
  lamps: [{ x: 0, y: 2, z: 1.5, r: 7, color: 0xffa27a, power: 0.6 }],
};

/** Wegleuchte: dieselbe Lampe in klein */
export const leuchte: Model = {
  ...NICHTS, name: 'Salzleuchte', area: { x0: -0.3, x1: 0.3, z0: -0.3, z1: 0.3, top: 3 },
  base: (g) => {
    g.cyl(0.07, 0.1, 2.3, 0, -0.2, 0, C.holzDunkel, DRY, 6);
    g.cyl(0.36, 0.3, 0.14, 0, 2.05, 0, C.holzDunkel, { snow: 0.2 }, 10);
    turn(g, [[0.28, 0], [0.38, 0.2], [0.34, 0.48], [0.18, 0.74], [0, 0.82]], 0, 2.18, 0, GLUT, { seg: 7, flat: true, glow: 1.5, snow: 0.1 });
  },
  detail: () => {},
  lamps: [{ x: 0, y: 2.4, z: 0, r: 7, color: 0xffa27a, power: 0.75 }],
};
