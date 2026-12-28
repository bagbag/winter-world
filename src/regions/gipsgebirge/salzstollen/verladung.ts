import { clamp, noise2 } from '../../../core/math.ts';
import { C, DRY, LIT, dot, hoop, jit, lamp, line, patch, ring, sheet, stick, turn, wire, type Model, type V3 } from './kit.ts';

/** Reichweite des Löffels: Haufen bei z = +ARM + 2,4, Gleismitte der Ringbahn bei z = −ARM */
export const ARM = 3.4;
const PY = 3.25;

export type LoeffelState = {
  /** 0 über dem Haufen … 1 über dem Wagen */
  readonly slew: number;
  /** 0 waagerecht … 1 in den Haufen getaucht, wirkt nur über dem Haufen */
  readonly dip: number;
  /** 0 … 1 ausgekippt */
  readonly roll: number;
  readonly loaded: boolean;
};

export const verladung: Model<LoeffelState> = {
  name: 'Verladung',
  area: { x0: -5.4, x1: 5.4, z0: -4.6, z1: 4.6, top: 4.9 },
  base: (g) => {
    // Bahnsteig aus Zuckerstücken, Kante zum Gleis
    g.box(10.4, 0.62, 3.6, 0, -0.1, -0.5, C.gipsSchatten);
    g.box(10.6, 0.16, 3.8, 0, 0.52, -0.5, C.gipsBruch, { snow: 0.7 });
    g.box(10.59, 0.05, 0.22, 0, 0.67, -2.2, C.salz, { snow: 0.2 });
    // Drehsäule: umgedrehter Kerzenständer
    turn(g, [[1.05, 0.66], [1.05, 0.82], [0.7, 0.95], [0.34, 1.15], [0.24, 1.6], [0.36, 1.85], [0.36, 2.0], [0.22, 2.2], [0.2, 2.8], [0.34, 2.95], [0.34, 3.08]], 0, 0, 0, C.messing, { seg: 18, soft: true, snow: 0.2 });
    // Stufen zum Hof
    for (let i = 0; i < 2; i++) g.box(1.8, 0.24 + i * 0.22, 0.4, 3.9, 0, 2.0 - i * 0.36, C.gipsBruch, { snow: 0.6 });
    for (const x of [-4.6, 4.6]) { g.cyl(0.07, 0.09, 2.6, x, 0.66, 0.9, C.petrol, {}, 7); g.beam([x, 3.2, 0.95], [x, 3.35, -0.4], 0.05, C.petrol); g.cone(0.38, 0.26, x, 3.02, -0.4, C.petrol, {}, 12); g.ball(0.14, x, 3.02, -0.4, LIT, { snow: 0, glow: 3 }, 8); }
  },
  detail: (g) => {
    for (let i = 0; i < 9; i++) g.box(0.03, 0.03, 3.79, -4.6 + i * 1.15, 0.665, -0.5, C.gipsSchatten, { snow: 0.4 });
    for (let i = 0; i < 14; i++) g.box(0.68, 0.5, 0.06, -4.8 + i * 0.74, 0.0, 1.3, i % 2 ? C.gipsBruch : 0xd9d2c5, { snow: 0.2 });
    // Sicherungskasten am rechten Mast. Drinnen steckt, was gerade da war.
    g.box(0.44, 0.56, 0.16, 4.6, 1.35, 0.78, C.petrol, { snow: 0.3 });
    patch(g, 0.2, 0.24, 4.6, 1.64, 0.695, C.messing, { ry: Math.PI });
    // Kurbel des Kranführers, Sitz aus einem Knopf
    g.cyl(0.05, 0.05, 0.75, -0.95, 0.66, 0.75, C.eisen, DRY, 6);
    turn(g, [[0, 1.4], [0.3, 1.4], [0.33, 1.45], [0.3, 1.5], [0.26, 1.46], [0, 1.46]], -0.95, 0, 0.75, C.petrol, { seg: 16, snow: 0.3 });
    for (const [x, z] of ring(4, 0.08, 0.785)) dot(g, 0.032, -0.95 + x, 1.468, 0.75 + z, C.dunkel, { rx: -Math.PI / 2 }, 6);
    hoop(g, 0.3, 0.03, -0.42, 1.72, 0.42, C.holzDunkel, { rx: 1.1, seg: 14, snow: 0 });
    wire(g, [-0.42, 1.72, 0.42], [-0.2, 1.3, 0.15], 0.035, C.eisen);
    // Säcke für den Personenzug: rosa Band heißt Salz
    for (const [x, y, z, r] of [[2.3, 0.68, -1.3, 0], [2.95, 0.68, -1.2, 0.5], [2.6, 0.68, -0.65, 1.2], [2.62, 1.12, -1.05, 0.3]] as const) g.at(x, y, z, r, () => {
      turn(g, [[0.2, 0], [0.32, 0.08], [0.33, 0.3], [0.2, 0.46], [0.08, 0.5], [0.15, 0.6], [0, 0.56]], 0, 0, 0, C.creme, { seg: 10, soft: true, snow: 0.4 });
      hoop(g, 0.1, 0.03, 0, 0.5, 0, C.salz, { seg: 10, snow: 0 });
      patch(g, 0.22, 0.16, 0, 0.24, 0.335, C.salz);
    });
    // Frachtbriefe an der Wäscheklammer, Salzspuren an der Kante, Rollwagen
    g.at(-3.4, 0.68, -0.4, -0.3, () => { g.cyl(0.04, 0.04, 1.2, 0, 0, 0, C.eisen, DRY, 6); for (const s of [-1, 1]) stick(g, 0.62, 0.1, 0.05, 0, 1.24, s * 0.05, C.holz, { rz: Math.PI / 2, rx: s * 0.06, snow: 0 }); for (let i = 0; i < 3; i++) { g.box(0.42, 0.56, 0.01, 0.05 * i - 0.05, 0.5 - i * 0.02, 0.1 + i * 0.015, C.gipsBruch, { snow: 0, rz: (i - 1) * 0.1 }); } for (let i = 0; i < 4; i++) patch(g, 0.28, 0.03, 0.05, 0.94 - i * 0.08, 0.138, C.petrolDunkel, { rz: 0.1 }); });
    for (let i = 0; i < 34; i++) g.box(0.08, 0.06, 0.08, (jit(i, 1) - 0.5) * 3.4, i % 3 ? 0.67 : 0.6715, -2.2 + jit(i, 2) * 2, i % 3 ? C.salz : C.salzHell, { ry: i, snow: 0 });
    g.at(-2.3, 0.68, -1.4, 0.2, () => { g.box(1.2, 0.08, 0.7, 0, 0.22, 0, C.holz, DRY); for (const x of [-0.42, 0.42]) for (const z of [-0.3, 0.3]) g.cyl(0.12, 0.12, 0.06, x, 0.09, z, C.eisen, { rx: Math.PI / 2, snow: 0 }, 10); line(g, [[0.6, 0.26, 0], [1.0, 0.9, 0], [1.0, 0.9, 0.2]], 0.03, C.eisen); for (let i = 0; i < 3; i++) g.box(0.3, 0.3, 0.3, -0.38 + i * 0.36, 0.3, (i % 2) * 0.1, C.creme, { ry: i * 0.2, snow: 0.3 }); });
  },
  parts: [
    {
      name: 'löffel', at: [0, PY, 0], draw: (g) => {
        g.cyl(0.24, 0.3, 0.3, 0, -0.24, 0, C.chromDunkel, DRY, 12);
        const o = { sx: 0.82, sz: 1.2, snow: 0 };
        turn(g, [[0, -0.52], [0.4, -0.44], [0.68, -0.22], [0.8, 0]], 0, 0.06, ARM, C.chrom, { ...o, seg: 20, soft: true });
        turn(g, [[0.8, 0], [0.74, 0.02], [0.62, -0.2], [0.36, -0.38], [0, -0.45]], 0, 0.06, ARM, 0x98a4ad, { ...o, seg: 20, soft: true });
        g.beam([0, 0.02, 0.2], [0, 0.08, ARM - 0.85], 0.1, C.chrom, DRY);
        g.beam([0, 0.02, 0.2], [0, 0.1, -1.5], 0.12, C.chrom, DRY);
        g.ball(0.26, 0, 0.1, -1.6, C.chrom, { snow: 0, sy: 0.3, sz: 1.5 }, 10);
        // Gegengewicht: Zuckerwürfel, ausgerechnet
        for (const [x, y, z] of [[-0.24, 0.2, -1.35], [0.24, 0.2, -1.35], [0, 0.66, -1.38]] as const) g.box(0.44, 0.44, 0.44, x, y, z, 0xffffff, { snow: 0, ry: x });
        line(g, [[-0.5, 0.2, -1.36], [-0.48, 0.66, -1.36], [0, 1.13, -1.38], [0.48, 0.66, -1.36], [0.5, 0.2, -1.36]], 0.025, C.faden);
      },
    },
    { name: 'löffelsalz', at: [0, PY, 0], draw: (g) => { turn(g, [[0.7, -0.02], [0.5, 0.18], [0.2, 0.34], [0, 0.36]], 0, 0.02, ARM, C.salz, { sx: 0.82, sz: 1.2, seg: 12, snow: 0, soft: true, glow: 0.1 }); } },
  ],
  pose: ({ slew, dip, roll, loaded }) => {
    const p = { ry: clamp(slew) * Math.PI, rx: clamp(dip) * 0.42 * (1 - clamp(slew)), rz: clamp(roll) * 1.9 };
    return { löffel: p, löffelsalz: { ...p, show: loaded } };
  },
  lamps: [lamp(-4.6, 2.9, -0.6, 5, 0.85), lamp(4.6, 2.9, -0.6, 5, 0.85)],
  windows: [],
  signs: [],
  smokes: [],
};

const HR = 3.6, HT = 3.0;
/** Höhe des Haufens bei Vorrat `fill`. Er wächst ähnlich zu sich selbst, deshalb stimmt auch sein Rauminhalt. */
export const heapHeight = (fill: number): number => HT * Math.cbrt(Math.max(0.02, clamp(fill)));

/** Salzhaufen auf einer Untertasse. Zustand ist der Vorrat 0…1 aus K3. */
export const salzhaufen: Model<number> = {
  name: 'Salzhaufen',
  area: { x0: -4.4, x1: 4.4, z0: -4.4, z1: 4.4, top: 4.2 },
  base: (g) => {
    turn(g, [[2.3, -0.3], [2.4, 0], [3.7, 0.12], [4.25, 0.42], [4.3, 0.5], [4.2, 0.5], [3.6, 0.24], [2.2, 0.14], [0, 0.14]], 0, 0, 0, C.gipsBruch, { seg: 40, soft: true, snow: 0.35 });
  },
  detail: (g) => {
    hoop(g, 4.2, 0.035, 0, 0.5, 0, C.petrol, { seg: 40, snow: 0 });
    hoop(g, 3.86, 0.03, 0, 0.335, 0, C.petrol, { seg: 40, snow: 0 });
    for (const [x, z, a] of ring(20, 4.02)) dot(g, 0.075, x, 0.44, z, C.salz, { ry: a, rx: -Math.PI / 2 - 0.35 }, 8);
    // Rührstäbchen als Pegel: Bei der untersten Marke wird es knapp
    g.at(-3.15, 0, 1.6, 0.15, () => {
      stick(g, 4.1, 0.34, 0.09, 0, 1.95, 0, C.holz, { rz: Math.PI / 2, snow: 0.3 });
      for (const [f, c] of [[0.2, C.faden], [0.4, 0xe0a63a], [1, 0x3f8a5c]] as const) patch(g, 0.32, 0.09, 0, heapHeight(f), 0.052, c);
      for (let i = 0; i < 12; i++) patch(g, i % 2 ? 0.1 : 0.17, 0.025, 0.08 - (i % 2 ? 0 : 0.03), 0.6 + i * 0.24, 0.051, C.holzTief);
    });
    // Schaufel aus einem Eislöffel, Krümel neben der Tasse
    g.beam([2.9, 0.5, 2.5], [3.35, 1.85, 2.05], 0.045, C.holz, DRY);
    g.box(0.5, 0.62, 0.05, 2.82, 0.16, 2.6, C.petrol, { rx: -0.35, ry: 0.7, snow: 0 });
    for (let i = 0; i < 30; i++) { const a = jit(i, 1) * 6.28, r = 3.5 + jit(i, 2) * 0.45; g.box(0.1, 0.09, 0.1, Math.sin(a) * r, 0.2 + (r - 3.5) * 0.35, Math.cos(a) * r, i % 3 ? C.salz : C.salzHell, { ry: i, snow: 0 }); }
  },
  parts: [{
    name: 'haufen', at: [0, 0.14, 0], draw: (g) => {
      const p = (u: number, v: number): V3 => { const a = u * Math.PI * 2, n = noise2(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6 + v * 2), r = v * HR * (0.93 + 0.12 * n); return [Math.sin(a) * r, HT * Math.max(0, 1.045 - Math.hypot(v, 0.09) - 0.041) * (0.93 + 0.14 * n * v), Math.cos(a) * r]; };
      sheet(g, 30, 9, (u, v) => p(u, v), C.salz, { snow: 0.12, flip: true, tint: (u, v) => 0.86 + 0.22 * noise2(u * 26, v * 9), glow: 0.06 });
      // Klumpen und glitzernde Körner
      for (let i = 0; i < 70; i++) { const u = jit(i, 1), v = 0.12 + 0.84 * Math.sqrt(jit(i, 2)), [x, y, z] = p(u, v), k = 0.05 + 0.1 * jit(i, 3) ** 2; g.box(k * 1.6, k * 1.4, k * 1.6, x, y - k * 0.6, z, i % 3 ? C.salzHell : C.salzTief, { ry: i, rx: i * 0.7, snow: 0, glow: i % 5 ? 0 : 0.5 }); }
    },
  }],
  pose: (fill) => { const k = heapHeight(fill) / HT; return { haufen: { sx: k, sy: k, sz: k } }; },
  lamps: [], windows: [], signs: [], smokes: [],
};
