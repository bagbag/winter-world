/** Geschirrhausen: Wer am Ofen wohnt, wohnt in dem, was zu lange darin stand. */
import { clamp } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, circle, loop, pipe, plate, polar, put, route, spin, windowAt, type P2 } from '../grosser-ofen/kit.ts';

const still = { parts: [], pose: () => ({}) } as const;
const GLAS = { kanne: 0x2f7f7c, kanneHell: 0x4da19b, milch: 0xf0e8d8, kobalt: 0x2f5f9e, ocker: 0xd59a3a, ockerDunkel: 0xb27a2c, tuer: 0x5f3f28 } as const;

/** Halbmesser des Umrisses in Höhe y */
function rim(p: readonly P2[], y: number): number {
  for (let i = 1; i < p.length; i++) if (p[i]![1] >= y) { const [a, b] = [p[i - 1]!, p[i]!]; return a[0] + (b[0] - a[0]) * clamp((y - a[1]) / (b[1] - a[1] || 1)); }
  return p.at(-1)![0];
}
type Pane = readonly [a: number, y: number, kind: number];
const PW = 0.78, PH = 0.86;
/** Laibungen: gerade Kästen in der runden Wand */
const reveals = (g: Geo, wall: readonly P2[], panes: readonly Pane[], tone: number): void => {
  for (const [a, y] of panes) { const r = rim(wall, y); g.at(...polar(r - 0.16, y, a), a, () => g.box(PW + 0.24, PH + 0.24, 0.5, 0, -PH / 2 - 0.12, 0, tone, { snow: 0.3 })); }
};
const openings = (wall: readonly P2[], panes: readonly Pane[]) => panes.map(([a, y, kind]) => { const r = rim(wall, y) + 0.11; return windowAt(...polar(r, y, a), a, PW, PH, kind); });
/** Vorbau mit Tür, Vorderkante bei z = 2,2 */
function porch(g: Geo, frame: number, door: number, hood: number): void {
  g.box(1.3, 1.86, 1.1, 0, -0.1, 1.6, frame, { snow: 0.2 });
  g.box(0.9, 1.62, 0.08, 0, 0.06, 2.16, door, DRY);
  g.cyl(0.78, 0.78, 1.24, 0, 1.18, 1.64, hood, { rx: Math.PI / 2, sz: 0.62, snow: 0.7 }, 14);
  g.box(1.3, 0.1, 0.5, 0, -0.03, 2.35, C.ziegel, { snow: 0.2 });
}
const trim = (g: Geo): void => {
  put(g, plate(circle(0.17, 0, 0, 10), 0.03), 0, 1.3, 2.2, 0xffd695, { snow: 0, glow: 0.9 });
  g.ball(0.05, 0.28, 0.86, 2.23, C.messing, DRY, 6);
};

/* ------------------------------------------------------------ Teekanne */
const KANNE: readonly P2[] = [[1.55, -0.2], [1.72, 0.2], [2.06, 0.85], [2.14, 1.5], [1.98, 2.2], [1.5, 2.85], [1.2, 3.02]];
const KANNE_FENSTER: readonly Pane[] = [[0.82, 1.5, 1], [-0.82, 1.5, 3], [2.4, 1.5, 4]];
export const teekanne: Model = {
  ...still, name: 'Teekanne', area: { x0: -3, x1: 3.75, z0: -2.2, z1: 2.6, top: 4.4 },
  base: (g) => {
    spin(g, KANNE, GLAS.kanne, { seg: 26, soft: true, snow: 0.25 });
    spin(g, [[1.32, 2.98], [1.36, 3.08], [1.05, 3.42], [0.45, 3.66], [0, 3.7]], GLAS.kanneHell, { seg: 22, soft: true, snow: 0.55 });
    g.ball(0.26, 0, 3.86, 0, C.creme, { snow: 0.5 }, 10);
    // Tülle: der Schornstein. Henkel gegenüber
    pipe(g, route([[1.7, 0.85, 0], [2.75, 1.2, 0], [2.95, 2.5, 0], [3.65, 3.1, 0]], 0.6, 1), (s) => 0.46 - s * 0.062, GLAS.kanne, { seg: 10, caps: true, snow: 0.3 });
    pipe(g, route([[-1.75, 2.45, 0], [-2.9, 2.6, 0], [-2.95, 0.9, 0], [-1.95, 0.75, 0]], 0.7, 1), 0.17, GLAS.kanneHell, { seg: 8, snow: 0.4 });
    reveals(g, KANNE, KANNE_FENSTER, C.creme);
    porch(g, C.creme, GLAS.tuer, GLAS.kanneHell);
  },
  detail: (g) => {
    trim(g);
    // Punkte in zwei Reihen, wie von Großmutter gemalt
    for (const [y, n] of [[0.72, 13], [2.32, 11]] as const) for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      if (Math.abs(Math.sin(a / 2)) < 0.3) continue;
      put(g, plate(circle(0.13, 0, 0, 9), 0.03), ...polar(rim(KANNE, y) + 0.005, y, a), C.creme, { ry: a, rx: y > 2 ? -0.62 : 0.4, snow: 0 });
    }
    // Teebeutel: hängt heraus, damit niemand den Deckel hebt
    g.beam([-0.9, 3.35, 0.75], [-1.32, 2.7, 1.3], 0.018, C.creme, DRY).beam([-1.32, 2.7, 1.3], [-1.45, 2.05, 1.62], 0.018, C.creme, DRY);
    g.box(1.1, 0.08, 0.44, 1.75, 0.42, 2.05, C.holz, { ry: 0.5, snow: 0.2 }).box(0.12, 0.42, 0.34, 1.4, 0, 2.22, C.holzDunkel, { ry: 0.5, snow: 0 }).box(0.12, 0.42, 0.34, 2.1, 0, 1.86, C.holzDunkel, { ry: 0.5, snow: 0 });
  },
  lamps: [{ x: 0, y: 2, z: 3.1, r: 5, color: C.warm, power: 0.55 }],
  windows: openings(KANNE, KANNE_FENSTER),
  signs: [{ text: 'Kamille', w: 0.62, h: 0.36, o: { bg: '#f1e6cc', fg: '#3b6b46', px: 110 }, at: [-1.46, 1.9, 1.68], ry: -0.7 }],
  smokes: [[3.7, 3.35, 0]],
};

/* ---------------------------------------------------------- Henkeltasse */
const BECHER: readonly P2[] = [[2.12, -0.2], [2.12, 0.14], [2, 0.22], [1.98, 1.5], [1.8, 2.3], [1.35, 2.82], [1.02, 2.95]];
const BECHER_FENSTER: readonly Pane[] = [[0.8, 1.35, 2], [-0.8, 1.35, 5], [-2.2, 1.35, 0]];
export const henkeltasse: Model = {
  ...still, name: 'Henkeltasse', area: { x0: -2.2, x1: 3.1, z0: -2.2, z1: 2.6, top: 3.7 },
  base: (g) => {
    spin(g, BECHER, GLAS.milch, { seg: 26, soft: true, snow: 0.2 });
    // Standring, jetzt Dachterrasse mit Schnee
    spin(g, [[1.02, 2.92], [1.02, 3.22], [0.86, 3.22], [0.86, 3], [0, 3]], GLAS.milch, { seg: 22, snow: 1 });
    for (const [y0, y1] of [[0.42, 0.62], [2, 2.12]] as const) spin(g, [[rim(BECHER, y0) + 0.02, y0], [rim(BECHER, y1) + 0.02, y1]], GLAS.kobalt, { seg: 26, snow: 0 });
    pipe(g, route([[1.85, 2.15, -0.3], [2.95, 2.2, -0.3], [3, 0.75, -0.3], [1.9, 0.7, -0.3]], 0.65, 1), 0.19, GLAS.kobalt, { seg: 8, snow: 0.5 });
    g.cyl(0.24, 0.28, 0.8, -0.45, 2.98, -0.3, C.tonHell, { snow: 0.3 }, 10).cyl(0.32, 0.32, 0.1, -0.45, 3.7, -0.3, C.ton, { snow: 0.5 }, 10);
    reveals(g, BECHER, BECHER_FENSTER, GLAS.kobalt);
    porch(g, GLAS.kobalt, 0x8a5a34, GLAS.milch);
  },
  detail: (g) => {
    trim(g);
    // Zwiebelmuster, freihändig: eine Blüte zwischen den Fenstern
    for (const a of [1.65, -1.5, 2.55]) {
      const [x, y, z] = polar(rim(BECHER, 1.35) + 0.01, 1.35, a);
      g.at(x, y, z, a, () => { for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; put(g, plate(circle(0.11, 0, 0, 8), 0.02), Math.sin(t) * 0.18, Math.cos(t) * 0.18, 0, GLAS.kobalt, DRY); } put(g, plate(circle(0.08, 0, 0, 8), 0.03), 0, 0, 0, GLAS.ocker, DRY); g.beam([0, -0.25, 0.01], [0.08, -0.62, 0.03], 0.02, GLAS.kobalt, DRY); });
    }
    // Löffel als Regenrinne, darunter ein Fass
    g.beam([-1.25, 2.9, 1.2], [-2.05, 0.75, 1.45], 0.04, C.stahl, DRY).ball(0.2, -1.2, 3.02, 1.18, C.stahl, { sy: 0.4, sz: 1.4, snow: 0.4 }, 9);
    g.cyl(0.34, 0.3, 0.7, -2.1, 0, 1.5, C.holz, { snow: 0 }, 10).cyl(0.29, 0.29, 0.02, -2.1, 0.68, 1.5, 0x9fc3cf, DRY, 10);
  },
  lamps: [{ x: 0, y: 2, z: 3.1, r: 5, color: C.warm, power: 0.55 }],
  windows: openings(BECHER, BECHER_FENSTER), signs: [], smokes: [[-0.45, 3.95, -0.3]],
};

/* ---------------------------------------------------------- Blumentopf */
const TOPFWAND: readonly P2[] = [[1.92, 0.82], [1.42, 3.1]];
const TOPF_FENSTER: readonly Pane[] = [[0.86, 1.72, 4], [-0.86, 1.72, 1], [2.5, 1.72, 2]];
export const blumentopf: Model = {
  ...still, name: 'Blumentopf', area: { x0: -2.2, x1: 2.2, z0: -2.2, z1: 2.6, top: 4.4 },
  base: (g) => {
    spin(g, [[2.12, -0.2], [2.12, 0.74], [1.94, 0.82]], GLAS.ockerDunkel, { seg: 24, snow: 0.3 });
    spin(g, TOPFWAND, GLAS.ocker, { seg: 24, snow: 0 });
    // Untersetzer als Dach, darin steht noch etwas vom letzten Schnee
    spin(g, [[1.4, 3.08], [1.95, 3.16], [2.05, 3.46], [1.92, 3.46], [1.84, 3.28], [0, 3.28]], GLAS.ockerDunkel, { seg: 24, snow: 0.8 });
    g.cyl(0.3, 0.42, 0.95, 0.55, 3.25, -0.4, C.ton, { snow: 0.2 }, 12).cyl(0.44, 0.44, 0.16, 0.55, 4.1, -0.4, C.tonHell, { snow: 0.6 }, 12);
    reveals(g, TOPFWAND, TOPF_FENSTER, C.creme);
    porch(g, GLAS.ockerDunkel, GLAS.kanne, GLAS.ocker);
  },
  detail: (g) => {
    trim(g);
    // Kante mit Kerben und zwei Kästen voll Schnittlauch: Vor diesen Fenstern friert es nie.
    for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) > 0.32) g.at(...polar(2.12, 0.18, a), a, () => g.box(0.2, 0.34, 0.03, 0, 0, 0, C.creme, { snow: 0, rz: i % 2 ? 0.7 : -0.7 })); }
    for (const a of [0.86, -0.86]) g.at(...polar(2.08, 1.08, a), a, () => { g.box(0.95, 0.2, 0.26, 0, 0, 0.08, C.ton, DRY); for (let i = 0; i < 9; i++) g.cone(0.035, 0.26 + (i % 3) * 0.07, -0.4 + i * 0.1, 0.18, 0.08, i % 2 ? 0x5f9a45 : 0x7bb356, { snow: 0, rz: (i % 3 - 1) * 0.15 }, 4); });
    loop(g, 0.3, 0.03, -1.45, 0.3, 1.65, C.eisen, { ry: -0.72 });
  },
  lamps: [{ x: 0, y: 2, z: 3.1, r: 5, color: C.warm, power: 0.55 }],
  windows: openings(TOPFWAND, TOPF_FENSTER), signs: [], smokes: [[0.55, 4.4, -0.4]],
};
