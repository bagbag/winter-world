import { TAU } from '../../../core/math.ts';
import { C, DRY, dot, face, hoop, hump, jit, lamp, line, patch, sheet, slab, stick, threadTag, turn, wire, type Hump, type Model, type P2, type V3 } from './kit.ts';

/** Drahtfenster: Hier ist der Gips abgeplatzt. Zeitung, Gitter, Lattung, dahinter nichts als eine Taschenuhr. Sie geht richtig. */
const M: Hump = { w: 8.4, h: 9.2, d: 5, b: 5, seed: 11.3 };
const X = 0.1, Y = 4.5, WATCH: V3 = [0.45, 4.35, -2.3], WR = 1.15;
const ragged = (u: number, seed: number, amp: number): number => {
  const n = 34, f = u * n, i = Math.floor(f), t = f - i, a = jit(i % n, seed), b = jit((i + 1) % n, seed);
  return 1 - amp + amp * (a + (b - a) * t) + 0.07 * Math.sin(u * TAU * 3 + seed);
};
const hole = (u: number, k = 1): P2 => { const a = u * TAU, r = ragged(u, 2, 0.2) * k; return [X + Math.cos(a) * 3.9 * r, Y + Math.sin(a) * 3.15 * r]; };
const on = (p: P2, inset: number): V3 => [p[0], p[1], face(M, p[0], p[1], inset)];
const torn = (x: number, y: number): number => Math.hypot((x - 0.45) / 1.75, (y - 4.3) / 1.6);

/** Jede Kante des Sechseckgitters einmal */
const honey = (edge: (a: P2, b: P2, k: number) => void): void => {
  const s = 0.52, h = s * Math.sqrt(3);
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const cx = X + i * s * 1.5, cy = Y + (j + (i & 1) / 2) * h, c: P2[] = [0, 1, 2, 3].map((k) => [cx + Math.cos((k * Math.PI) / 3) * s, cy + Math.sin((k * Math.PI) / 3) * s] as const);
    for (let k = 0; k < 3; k++) edge(c[k]!, c[k + 1]!, k);
  }
};

export const drahtfenster: Model<{ readonly hour: number }> = {
  name: 'Drahtfenster',
  area: { x0: -9.4, x1: 9.4, z0: -11, z1: 4.6, top: 10 },
  base: (g) => {
    hump(g, M, (u) => hole(u), [X, Y], 68, 14);
    // Bruchkante, dann Zeitung, dann nichts
    sheet(g, 68, 2, (u, v) => { const p = hole(u, 1 - 0.02 * v), q = on(p, v * 0.5); return [q[0], q[1], q[2] + (v === 0.5 ? 0.05 * (jit(Math.round(u * 68), 6) - 0.5) : 0)]; }, C.gipsBruch, { snow: 0.3 });
    sheet(g, 68, 2, (u, v) => on(hole(u, 1.03 - v * (0.13 + 0.17 * ragged(u, 8, 1))), 0.46 + 0.06 * v), C.zeitung, { snow: 0, tint: (u, v) => 0.82 + 0.18 * jit(Math.round(u * 34), 3) - 0.12 * v });
    // Innenseite des hohlen Bergs
    sheet(g, 30, 8, (u, v) => {
      const a = u * TAU, out = Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5), shut = v < 0.75 ? 1 : 1 - (v - 0.75) / 0.25;
      return [X + Math.cos(a) * (3.8 + 1.9 * out) * shut, Math.max(0.1, Y + Math.sin(a) * (3.05 + 0.9 * out) * shut), -1.1 - 6.2 * Math.min(1, v * 1.25)];
    }, 0x7d6854, { flat: true, snow: 0, glow: -0.12, tint: (u, v) => (0.95 - 0.5 * v) * (0.8 + 0.3 * jit(Math.round(u * 30), Math.round(v * 8))) });
    // Lattung
    for (const [x, z, h] of [[-3.1, -1.8, 6.5], [3.7, -1.9, 6.3], [-1.6, -5.6, 7.6], [2.6, -5.8, 7.6]] as const) g.box(0.34, h, 0.2, x, 0.1, z, C.holz, DRY);
    for (const [y, z] of [[1.75, -5.3], [6.9, -5.4]] as const) g.box(10, 0.3, 0.24, 0, y, z, C.holz, DRY);
    g.beam([-3.0, 1.4, -5.75], [2.8, 6.6, -5.9], 0.13, C.holzDunkel, DRY);
    // Maschendraht aus Sechsecken; in der Mitte ist er aufgebogen
    const inside = (x: number, y: number) => { const a = Math.atan2((y - Y) / 3.15, (x - X) / 3.9); return Math.hypot((x - X) / 3.9, (y - Y) / 3.15) < ragged((a / TAU + 1) % 1, 2, 0.2) * 1.02 && torn(x, y) > 1; };
    honey((a, b, k) => {
      if (inside(...a) && inside(...b)) return wire(g, on(a, 0.66), on(b, 0.66), k === 1 ? 0.045 : 0.032, C.chromDunkel);
      // abgerissenes Ende: ragt nach vorn heraus
      const [p, q] = inside(...a) ? [a, b] : [b, a];
      if (!inside(...p) || torn(...q) > 1) return;
      const f = on(p, 0.66), d: P2 = [q[0] - p[0], q[1] - p[1]], w = 0.35 + 0.3 * jit(p[0] * 7, p[1]);
      line(g, [f, [f[0] + d[0] * 0.45, f[1] + d[1] * 0.45, f[2] + 0.12], [f[0] + d[0] * 0.55, f[1] + d[1] * 0.55, f[2] + w]], 0.032, C.chromDunkel);
    });
    // Uhr: Kette, Gehäuse, Zifferblatt
    g.at(...WATCH, 0, () => {
      turn(g, [[0, -0.2], [WR * 0.8, -0.16], [WR, 0], [WR, 0.1], [WR * 0.93, 0.17], [WR * 0.88, 0.12]], 0, 0, 0, C.messing, { rx: Math.PI / 2, seg: 32, soft: true, snow: 0, glow: 0.12 });
      dot(g, WR * 0.9, 0, 0, 0.115, 0xfff4da, { glow: -0.42 }, 32);
      g.cyl(0.13, 0.13, 0.24, 0, WR - 0.02, 0, C.messing, DRY, 10);
      hoop(g, 0.22, 0.045, 0, WR + 0.4, 0, C.messing, { rx: Math.PI / 2, seg: 16, snow: 0 });
    });
    g.box(1.6, 0.2, 0.2, WATCH[0], 7.35, WATCH[2] - 0.05, C.holz, DRY);
  },
  detail: (g) => {
    // Zifferblatt: zwölf Striche, drei davon kräftig
    g.at(...WATCH, 0, () => {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; patch(g, i % 3 ? 0.05 : 0.09, i % 3 ? 0.13 : 0.2, Math.sin(a) * 0.82, Math.cos(a) * 0.82, 0.122, C.holzTief, { rz: -a }); }
      for (let i = 0; i < 60; i++) if (i % 5) { const a = (i / 60) * TAU; patch(g, 0.015, 0.05, Math.sin(a) * 0.9, Math.cos(a) * 0.9, 0.121, C.holzTief, { rz: -a }); }
      for (let i = 0; i < 8; i++) hoop(g, 0.1, 0.03, 0, WR + 0.68 + i * 0.16, 0, C.messing, { rx: Math.PI / 2, ry: i % 2 ? Math.PI / 2 : 0, seg: 8, snow: 0 });
    });
    threadTag(g, WATCH[0] + 1.02, WATCH[1] + 0.35, WATCH[2] + 0.15, 0.55);
    // Zeitungsschnipsel: Spalten, Überschriften, hier und da ein Bild
    for (let i = 0; i < 40; i++) {
      const u = (i + 0.3 * jit(i, 1)) / 40, k = 0.93 - 0.05 * jit(i, 2), p = hole(u, k), q = on(p, 0.42 - 0.012 * (i % 3)), up = on([p[0], p[1] + 0.1], 0.42), side = on([p[0] + 0.1, p[1]], 0.42), slope = Math.atan2(q[2] - up[2], 0.1), yaw = Math.atan2(q[2] - side[2], 0.1);
      g.at(...q, yaw, () => {
        const rx = -slope, rz = (jit(i, 3) - 0.5) * 1.1, put = (w: number, h: number, x: number, y: number, z: number, c: number) => patch(g, w, h, x * Math.cos(rz) - y * Math.sin(rz), (x * Math.sin(rz) + y * Math.cos(rz)) * Math.cos(rx), z + (x * Math.sin(rz) + y * Math.cos(rz)) * Math.sin(rx), c, { rz, rx });
        put(0.72, 0.52, 0, 0, 0, [0xd8d1c0, 0xc9c1ae, 0xe0d9c9][i % 3]!);
        put(0.5, 0.07, 0, 0.17, 0.008, C.druck);
        if (i % 4 === 0) { put(0.26, 0.22, -0.15, -0.05, 0.008, 0x8d8a83); put(0.12, 0.12, -0.15, -0.06, 0.014, C.druck); for (let r = 0; r < 3; r++) put(0.22, 0.025, 0.16, 0.04 - r * 0.08, 0.008, 0x85817a); }
        else for (let r = 0; r < 4; r++) for (const x of [-0.16, 0.16]) put(0.25 - 0.07 * jit(i, r + x), 0.024, x, 0.07 - r * 0.075, 0.008, 0x85817a);
      });
    }
    // Was der Erbauer liegen ließ: halber Keks, Leimtopf, Bleistift
    g.at(-0.35, 2.05, -5.0, 0, () => {
      g.box(3.2, 0.1, 0.9, 0.3, -0.05, 0, C.holzDunkel, DRY);
      // Keks mit Bissstelle oben links
      const bite = Array.from({ length: 30 }, (_, i): P2 => { const a = (i / 30) * TAU, x = Math.cos(a) * 0.6, y = Math.sin(a) * 0.6, d = Math.hypot(x + 0.42, y - 0.42), k = d < 0.42 ? 0.45 + 0.09 * (i % 2) : 1; return [x * k, y * k]; });
      g.at(0.2, 0.6, 0.05, 0.1, () => { slab(g, bite, 0.16, 0, 0, 0, 0xc68a48, { rx: -0.2, snow: 0 }); for (const [x, y] of [[0.05, 0.02], [0.3, 0.2], [0.36, -0.12], [0.12, -0.32], [-0.2, -0.3], [-0.38, -0.08], [0.12, 0.38], [-0.1, -0.08]] as const) g.ball(0.07, x, y, 0.08 - y * 0.2, 0x4a2a1a, DRY, 6); });
      g.cyl(0.3, 0.3, 0.62, 1.4, 0.05, 0, C.creme, DRY, 14); g.cyl(0.12, 0.2, 0.3, 1.4, 0.67, 0, C.faden, DRY, 10); patch(g, 0.3, 0.2, 1.4, 0.4, 0.31, C.petrol);
      g.beam([-1.1, 0.14, 0.1], [-0.55, 0.14, 0.35], 0.07, 0xe0a63a, DRY); g.beam([-0.55, 0.14, 0.35], [-0.42, 0.14, 0.41], 0.035, C.holzTief, DRY);
    });
    // Abgeplatzter Gips am Boden, ein Eimer und ein gescheiterter Flicken
    for (let i = 0; i < 26; i++) { const x = (jit(i, 1) - 0.5) * 9, r = 0.14 + 0.3 * jit(i, 2) ** 2; g.ball(r, x, 0, 0.75 + 1.5 * jit(i, 3), i % 4 ? C.gipsBruch : C.zeitung, { sy: 0.45, ry: i, rz: (jit(i, 4) - 0.5) * 0.6, snow: 0.3 }, 5); }
    g.at(5.3, 0, 1.6, -0.4, () => {
      turn(g, [[0, 0], [0.38, 0], [0.5, 0.75], [0.54, 0.77], [0.45, 0.74], [0.42, 0.5], [0, 0.54]], 0, 0, 0, C.petrol, { seg: 16, snow: 0 });
      g.cyl(0.42, 0.42, 0.02, 0, 0.55, 0, C.gipsBruch, DRY, 14);
      line(g, [[-0.5, 0.74, 0], [-0.3, 1.15, 0.1], [0.3, 1.15, 0.1], [0.5, 0.74, 0]], 0.025, C.chrom);
      g.box(0.34, 0.03, 0.44, 0.85, 0.02, 0.2, C.chrom, { ry: 0.5, snow: 0 }); g.beam([0.95, 0.05, 0.42], [1.1, 0.16, 0.7], 0.045, C.holz, DRY);
    });
    // Aussichtssteg mit Leine
    for (let i = 0; i < 11; i++) stick(g, 1.9, 0.5, 0.09, -2.6 + i * 0.52, 0.42, 3.1, i % 3 ? C.holz : 0xb9874a, { rx: Math.PI / 2, ry: Math.PI / 2 + (jit(i) - 0.5) * 0.05, snow: 0.35 });
    for (const x of [-2.4, 0, 2.4]) for (const z of [2.4, 3.8]) g.box(0.14, 0.5, 0.14, x, -0.08, z, C.holzDunkel);
    for (const x of [-2.7, -0.9, 0.9, 2.7]) { wire(g, [x, 0.4, 2.28], [x, 1.25, 2.28], 0.045, C.holzDunkel); g.ball(0.08, x, 1.28, 2.28, C.salz, { snow: 0.2 }, 7); }
    for (let i = 0; i < 3; i++) line(g, [0, 1, 2, 3, 4].map((k): V3 => [-2.7 + i * 1.8 + k * 0.45, 1.15 - 0.14 * Math.sin((k / 4) * Math.PI), 2.28]), 0.03, C.faden);
    g.box(1.3, 0.22, 0.45, 3.3, 0, 3.1, C.gipsBruch, { snow: 0.6 });
    // Pfahl des Hinweisschilds
    g.at(-4.6, 0, 2.6, 0.25, () => { stick(g, 1.9, 0.22, 0.1, 0, 0.92, -0.1, C.holz, { rz: Math.PI / 2 }); g.box(2.5, 0.92, 0.06, 0, 1.29, -0.04, C.holzTief); });
  },
  parts: [
    { name: 'stunde', at: [WATCH[0], WATCH[1], WATCH[2] + 0.135], draw: (g) => { patch(g, 0.09, 0.5, 0, 0.2, 0, C.holzTief); dot(g, 0.09, 0, 0.42, 0.001, C.holzTief); } },
    { name: 'minute', at: [WATCH[0], WATCH[1], WATCH[2] + 0.145], draw: (g) => { patch(g, 0.05, 0.86, 0, 0.32, 0, C.holzTief); dot(g, 0.07, 0, 0, 0.002, C.messing); } },
  ],
  pose: ({ hour }) => ({ stunde: { rz: (-hour / 12) * TAU }, minute: { rz: -(hour % 1) * TAU } }),
  lamps: [lamp(0.4, 4, -2, 5, 0.35, 0xffdca0), lamp(-1, 1.5, 3.4, 5, 0.35)],
  windows: [],
  signs: [{ text: 'Der Berg ist hohl.\n(Theorie)', w: 2.3, h: 0.78, o: { bg: '#f0e4cb', fg: '#4c3324', px: 130 }, at: [-4.6, 1.75, 2.6], ry: 0.25 }],
  smokes: [],
};
