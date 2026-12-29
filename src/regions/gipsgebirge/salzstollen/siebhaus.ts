import type { Geo, Opt } from '../../../view/geo.ts';
import { TAU } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, brocken, dot, hoop, jit, lamp, line, patch, sheet, slab, turn, windowAt, wire, type Model, type P2, type V3 } from './kit.ts';

/*
 * Sieb- und Packhaus: ein Salzkarton mit Ausgießer. Von rechts kommt das Salz durch einen Trinkhalm vom Turm und mit einem
 * Korkenzieher aus dem Kipptrichter, vorn wird gesiebt und gepackt, links läuft es über den Ausgießer auf den Haufen.
 * Innen: packraum.ts.
 */
export const W = 5.8, DZ = 4.2, F = DZ / 2;
const H = 8.4, CW = 4.4, CH = 4.1;
const FUNNEL: V3 = [5.2, 0.95, 3.3], FEED: V3 = [2.85, 3.3, 1.0];
const straw = (g: Geo, pts: readonly V3[], r: number, n: number): void => {
  // Längs gestreift, damit der Halm auch ohne Textur als Trinkhalm gilt
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1], p[2] - pts[i]![2])), sum = len.reduce((a, b) => a + b, 0);
  const at = (t: number): V3 => { let d = t * sum, i = 0; while (i < len.length - 1 && d > len[i]!) d -= len[i++]!; const k = d / len[i]!, a = pts[i]!, b = pts[i + 1]!; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  const frame = (t: number): V3 => { const a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01)), x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l, 0]; };
  for (let i = 0; i < n; i++) sheet(g, 12, 1, (u, v) => { const t = (i + v) / n, p = at(t), m = frame(t), a = u * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r; return [p[0] + m[0] * c, p[1] + m[1] * c, p[2] + s]; }, i % 2 ? C.gipsBruch : C.salz, { snow: 0.4, glow: 0.16 });
};

/** Salztüte mit Banderole und Klammer */
export const tuete = (g: Geo, x: number, y: number, z: number, k = 1, ry = 0, o: Opt = { snow: 0.3 }, papier: number = C.gipsBruch): void => g.at(x, y, z, ry, () => {
  g.box(0.34, 0.4, 0.24, 0, 0, 0, papier, o);
  g.box(0.345, 0.16, 0.245, 0, 0.1, 0, C.salz, DRY);
  g.roof(0.34, 0.1, 0.24, 0, 0.4, 0, papier, o);
  g.box(0.2, 0.06, 0.03, 0, 0.44, 0, C.petrol, DRY);
}, k);

const SIEVES = [[3.62, 0.95, 0.14, C.holz], [2.8, 0.85, 0.1, C.chrom], [2.0, 0.75, 0.07, C.messing]] as const;
const sieve = (g: Geo, i: number): void => g.at(0, SIEVES[i]![0], 0, 0, () => {
  const [, r, gap, rim] = SIEVES[i]!;
  turn(g, [[r, -0.1], [r + 0.06, -0.1], [r + 0.06, 0.14], [r, 0.14], [r, -0.1]], 0, 0, 0, rim, { seg: 20, snow: 0, stuff: i ? 'metall' : 'holz' });
  for (let k = -Math.floor(r / gap / 1.6); k <= r / gap / 1.6; k++) {
    const d = k * gap * 1.6, l = Math.sqrt(Math.max(0, r * r - d * d));
    if (l < 0.1) continue;
    wire(g, [-l, -0.06, d], [l, -0.06, d], 0.012, C.chromDunkel);
    wire(g, [d, -0.06, -l], [d, -0.06, l], 0.012, C.chromDunkel);
  }
  for (let k = 0; k < 9; k++) g.ball(0.07 + gap * 0.6 * jit(k, i), (jit(k, 1 + i) - 0.5) * r * 1.2, -0.01, (jit(k, 4 + i) - 0.5) * r * 1.2, k % 2 ? C.salz : C.salzHell, { snow: 0, stuff: 'schnee' }, 5);
  g.box(1.8 - r, 0.06, 0.1, (r + 1.8) / 2, -0.02, 0, C.eisen, DRY);
});

export type SiebState = {
  /** Takt der Siebe und der Schnecke, stetig wachsend (1 = ein Hub) */
  readonly run: number;
  /** Salz fließt */
  readonly flow: boolean;
};

export const siebhaus: Model<SiebState> = {
  name: 'Sieb- und Packhaus',
  area: { x0: -7.4, x1: 9, z0: -4.2, z1: 4.6, top: 10.4 },
  base: (g) => {
    g.box(W + 0.7, 0.5, DZ + 0.7, 0, -0.3, 0, C.gipsSchatten);
    // Karton: Rückwand, Seiten, Front mit herausgetrenntem Fenster
    g.box(W, H, 0.16, 0, 0.2, -F + 0.08, C.creme, DRY);
    for (const s of [-1, 1]) g.box(0.16, H, DZ - 0.32, s * (W / 2 - 0.08), 0.2, 0, C.creme, DRY);
    slab(g, [[-W / 2, 0.2], [W / 2, 0.2], [W / 2, H + 0.2], [-W / 2, H + 0.2]], 0.16, 0, 0, F - 0.08, C.creme, { snow: 0, holes: [[[-CW / 2, 0.3], [CW / 2, 0.3], [CW / 2, CH], [CW / 2 - 0.5, CH + 0.45], [-CW / 2 + 0.5, CH + 0.45], [-CW / 2, CH]]] });
    // Oberteil geschlossen: Deckel und Laschen
    g.box(W + 0.016, 0.12, DZ + 0.016, 0, H + 0.14, 0, 0xe2d3b4, { snow: 0.8 });
    g.box(W, 0.1, 1.9, 0, H + 0.5, F + 0.5, C.creme, { rx: 0.5, snow: 0.7 });
    g.box(1.6, 0.1, DZ - 0.2, -W / 2 - 0.45, H + 0.62, 0, C.creme, { rz: -0.55, snow: 0.7 });
    g.box(W - 0.4, 0.1, 1.4, 0, H + 0.55, -F - 0.3, 0xe2d3b4, { rx: -0.6, snow: 0.7 });
    // Banderole und Bild: So sieht die Ware aus, das liest auch ein Kind
    for (const y of [4.95, 8.05]) g.box(W + 0.05, 0.3, DZ + 0.05, 0, y, 0, C.salz, DRY);
    g.box(W + 0.03, 0.1, DZ + 0.03, 0, 5.36, 0, C.petrol, DRY);
    // Halm vom Turm, mit Knick
    straw(g, [[8.45, 4.6, 0], [2.5, 9.75, 0], [1.4, 9.85, 0], [0.9, 9.3, 0], [0.8, 8.3, 0]], 0.46, 17);
    g.beam([5.6, 0, 0], [5.6, 6.95, 0], 0.13, C.petrol);
    // Kipptrichter
    turn(g, [[0.2, 0.05], [0.34, 0.45], [1.0, 0.95], [1.12, 0.97], [1.12, 1.05], [0.98, 1.03], [0.3, 0.52], [0, 0.5]], FUNNEL[0], 0, FUNNEL[2], C.chrom, { seg: 22, snow: 0.1 });
    // Ausgießer: aufgeklappte Blechlasche, dahinter die Rinne zum Haufen
    g.box(0.1, 1.5, 1.5, -W / 2 - 0.4, 3.9, -0.9, C.chrom, { rz: 0.5, snow: 0.2 });
    g.box(0.12, 1.3, 1.3, -W / 2 - 0.02, 4.0, -0.9, C.dunkel, DRY);
    const a: V3 = [-W / 2 - 0.1, 4.35, -1.1], b: V3 = [-7.0, 3.95, -3.3];
    for (const both of [false, true]) sheet(g, 8, 4, (u, v) => { const k = Math.PI * (1 + u), c = Math.cos(k) * 0.42, s = Math.sin(k) * 0.42, nx = 0.47, nz = -0.88; return [a[0] + (b[0] - a[0]) * v + nx * c, a[1] + (b[1] - a[1]) * v + 0.3 + s, a[2] + (b[2] - a[2]) * v + nz * c]; }, C.chrom, { flip: both, snow: 0.1 });
    for (const t of [0.45, 0.92]) for (const s of [-0.3, 0.3]) g.beam([a[0] + (b[0] - a[0]) * t + s, -0.2, a[2] + (b[2] - a[2]) * t], [a[0] + (b[0] - a[0]) * t + s * 0.6, 4.1 - t * 0.35, a[2] + (b[2] - a[2]) * t], 0.07, C.petrol);
  },
  detail: (g) => {
    // Reißlinie am Ausschnitt, Pappkanten
    const edge: P2[] = [[-CW / 2, 0.3], [-CW / 2, CH], [-CW / 2 + 0.5, CH + 0.45], [CW / 2 - 0.5, CH + 0.45], [CW / 2, CH], [CW / 2, 0.3]];
    for (let i = 1; i < edge.length; i++) { const [p, q] = [edge[i - 1]!, edge[i]!], n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.24); for (let k = 0; k < n; k++) g.box(0.12, 0.07, 0.2, p[0] + ((q[0] - p[0]) * (k + 0.5)) / n, p[1] + ((q[1] - p[1]) * (k + 0.5)) / n - 0.03, F - 0.08, 0xb98f5c, { snow: 0, rz: Math.atan2(q[1] - p[1], q[0] - p[0]) }); }
    for (const s of [-1, 1]) for (let i = 0; i < 26; i++) patch(g, 0.05, 0.1, s * (W / 2 + 0.012), 0.4 + i * 0.31, F - 0.06, 0xb98f5c, { ry: s * Math.PI / 2 });
    // Werbebild: Streuer, aus dem rosa Salz fällt
    g.at(-1.75, 6.75, F + 0.012, 0, () => {
      dot(g, 1.0, 0, 0, 0, C.petrol, undefined, 28);
      dot(g, 0.9, 0, 0, 0.012, C.gipsBruch, undefined, 28);
      g.at(0.15, 0.15, 0.024, 0, () => { patch(g, 0.42, 0.62, 0, 0, 0, C.salz, { rz: 2.3 }); patch(g, 0.46, 0.2, -0.3, -0.27, 0.01, C.chromDunkel, { rz: 2.3 }); dot(g, 0.21, -0.37, -0.33, 0.005, C.chromDunkel); });
      for (let i = 0; i < 9; i++) patch(g, 0.07, 0.07, -0.5 + jit(i, 1) * 0.3, -0.38 - jit(i, 2) * 0.36, 0.03, C.salzTief, { rz: i });
    });
    // Draußen: gestapelte Tüten auf einer Palette, Korkpoller am Trichter
    g.at(-1.7, 0, 3.5, 0.12, () => {
      for (const z of [-0.4, 0, 0.4]) g.box(1.7, 0.08, 0.2, 0, 0.12, z, C.holz, { snow: 0.3 });
      for (const x of [-0.7, 0.7]) g.box(0.12, 0.12, 1.0, x, 0, 0, C.holzDunkel, DRY);
      for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) for (const z of [-0.24, 0.24]) tuete(g, -0.6 + i * 0.4 + y * 0.2, 0.2 + y * 0.44, z);
      // Roter Faden, einmal über die beiden obersten Tüten rechts gelegt: vorn hinauf, über beide Firste, hinten hinunter
      line(g, [[0.2, 1.09, 0.375], [0.2, 1.48, 0.375], [0.2, 1.59, 0.24], [0.2, 1.5, 0.1], [0.2, 1.5, -0.1], [0.2, 1.59, -0.24], [0.2, 1.48, -0.375], [0.2, 1.09, -0.375]], 0.02, C.faden);
    });
    // Halm: Manschetten; Trichter: Rand; Rinne: Salz darin
    hoop(g, 0.5, 0.05, 7.6, 5.33, 0, C.petrol, { rz: 0.86, seg: 16, snow: 0 });
    for (const [x, y, t] of [[2.2, 9.78, 1.45], [1.9, 9.8, 1.5], [1.6, 9.83, 1.55]] as const) hoop(g, 0.47, 0.06, x, y, 0, C.gipsBruch, { rz: t, seg: 16, snow: 0.3 });
    turn(g, [[0.9, 0.98], [0.5, 1.12], [0, 1.2]], FUNNEL[0], 0, FUNNEL[2], C.salz, { seg: 16, snow: 0, soft: true });
    hoop(g, 1.12, 0.05, FUNNEL[0], 1.01, FUNNEL[2], 0xe3eaee, { seg: 22, snow: 0 });
    for (let i = 0; i < 14; i++) { const t = 0.05 + i * 0.066; brocken(g, 0.18, -3.0 - 4.0 * t, 4.42 - 0.4 * t, -1.1 - 2.2 * t, i % 3 ? C.salz : C.salzHell, { ry: i }); }
    // Mundstück der Schnecke am Karton
    g.box(0.24, 0.8, 0.8, W / 2 + 0.06, 2.9, 1.0, C.chrom, DRY);
    // Fensterläden hinten
    for (const x of [-1.4, 1.4]) for (const s of [-1, 1]) g.box(0.32, 1.2, 0.06, x + s * 0.72, 2.1, -F - 0.03, C.petrol, DRY);
  },
  parts: [
    // Ober- und Untersieb schwingen gemeinsam, das mittlere dagegen
    { name: 'siebe', at: [0, 0, -0.5], draw: (g) => { sieve(g, 0); sieve(g, 2); } },
    { name: 'mittelsieb', at: [0, 0, -0.5], draw: (g) => sieve(g, 1) },
    {
      name: 'schnecke', at: FUNNEL, draw: (g) => {
        // Korkenzieher entlang z
        const l = Math.hypot(FEED[0] - FUNNEL[0], FEED[1] - FUNNEL[1], FEED[2] - FUNNEL[2]) + 0.1, n = 48, p = (i: number): V3 => [Math.cos(i * 0.6) * 0.26, Math.sin(i * 0.6) * 0.26, (i / n) * l];
        for (let i = 0; i < n; i++) g.beam(p(i), p(i + 1), 0.06, C.chrom, DRY);
        g.beam([0, 0, 0.2], [0, 0, l], 0.035, C.chromDunkel, DRY);
      },
    },
  ],
  pose: ({ run, flow }) => {
    const s = Math.sin(run * TAU), d: V3 = [FEED[0] - FUNNEL[0], FEED[1] - FUNNEL[1], FEED[2] - FUNNEL[2]], l = Math.hypot(...d);
    const ry = Math.PI - Math.asin(d[0] / l), c = Math.cos(ry), rx = Math.atan2(-d[1] / c, d[2] / c);
    return { siebe: { x: s * 0.13 }, mittelsieb: { x: -s * 0.13 }, schnecke: { rx, ry, rz: flow ? run * 4 : 0 } };
  },
  lamps: [lamp(0, 3, 4, 5.5, 0.8), lamp(5.2, 2.6, 4.2, 3.5, 0.35)],
  windows: [windowAt(-1.4, 2.7, -F - 0.01, Math.PI, 1.0, 1.2, KIND.regal), windowAt(1.4, 2.7, -F - 0.01, Math.PI, 1.0, 1.2, KIND.leser), windowAt(-W / 2 - 0.01, 2.2, 0.8, -Math.PI / 2, 0.9, 1.1, KIND.pflanze)],
  signs: [
    { text: 'Salz', w: 2.7, h: 1.35, o: { bg: '#f0e4cb', fg: '#c25a76', font: '"UnifrakturCook", serif', px: 90 }, at: [1.05, 6.95, F + 0.02], ry: 0 },
    { text: 'grob · fein · beleidigt', w: 2.7, h: 0.34, o: { bg: '#f0e4cb', fg: '#1f474f', border: '', px: 120 }, at: [1.05, 5.95, F + 0.021], ry: 0 },
    { text: 'Hier öffnen', w: 1.5, h: 0.24, o: { bg: '#f0e4cb', fg: '#7d5433', border: '', px: 130 }, at: [0, 4.75, F + 0.005], ry: 0 },
  ],
  smokes: [],
};
