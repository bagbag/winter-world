import type { Model, V3 } from '../../model.ts';
import { C, DRY, circle, sheet, stitch, strand, tube, turn } from './kit.ts';

/** Zwei Stricknadeln über einen Bach. Dazwischen hängt noch die Reihe, an der jemand aufgehört hat: Das ist der Gehweg. Läuft entlang x, Gehhöhe an den Enden 0,62. */
const HALF = 6.6, WAY = 1.05, NY = 0.95, R = 0.24;
/** Gehfläche: hängt zwischen den Nadeln leicht durch */
export const walkY = (x: number): number => 0.62 - 0.2 * (1 - (x / HALF) ** 2);
const sole = (u: number, v: number): V3 => {
  const x = (u - 0.5) * 2 * HALF, k = (0.5 - v) * 2;
  return [x, walkY(x) + Math.abs(k) ** 4 * (NY - walkY(x)), k * (WAY + 0.12)];
};
/** Farbe je Reihe: Restwolle */
const YARN = [C.garnrot, C.garnrot, C.creme, C.petrolHell, C.petrolHell, C.creme, C.senf, C.senf, C.creme, C.heide, C.heide, C.creme] as const;
const ROWS = 36, CUSHION = HALF + 0.75;

export const nadelbruecke: Model<unknown> = {
  name: 'Nadelbrücke',
  area: { x0: -9.6, x1: 9.6, z0: -2.4, z1: 2.4, top: 3.2 },
  base: (g) => {
    for (const s of [-1, 1]) {
      // Nadeln liegen gegenläufig: hier die Spitze, drüben der Knauf
      const z = s * (WAY + 0.2), a = -s * (HALF + 1.7), b = s * (HALF + 1.5);
      g.cyl(R, R, 2 * HALF + 3.2, (a + b) / 2, NY - HALF - 1.6, z, s > 0 ? 0xc9cfd3 : C.messing, { rz: Math.PI / 2, snow: 0.7 }, 12);
      g.cone(R, 1.1, a - s * 0.53, NY - 0.55, z, s > 0 ? 0xc9cfd3 : C.messing, { rz: s * Math.PI / 2, snow: 0.6 }, 12);
      turn(g, [[0, 0], [0.5, 0.06], [0.58, 0.2], [0.5, 0.34], [0.26, 0.42]], b + s * 0.36, NY, z, s > 0 ? C.garnrot : C.petrol, { rz: s * Math.PI / 2, seg: 16, soft: true, snow: 0.5 });
      // Nadelkissen als Widerlager
      g.at(s * CUSHION, 0, 0, 0, () => {
        g.ball(1.9, 0, -0.35, 0, s > 0 ? C.garnrot : 0x3d6f4c, { sy: 0.54, sx: 0.72, snow: 0.5 }, 20);
      });
      g.box(1.5, 0.1, 1.9, s * (HALF + 0.75), 0.6, 0, C.holzHell, { snow: 0.7 });
    }
    sheet(g, ROWS, 8, sole, 0xffffff, { snow: 0.35, paint: (i) => YARN[i % YARN.length]!, back: C.creme });
    // Zwei Laternen aus langen Stecknadeln
    for (const s of [-1, 1]) {
      const x = s * (HALF + 0.35), z = s * 1.85;
      g.cyl(0.05, 0.05, 2.7, x, 0, z, C.stahl, DRY, 6);
      g.ball(0.27, x, 2.85, z, 0xffcf8a, { glow: 3.4, snow: 0 }, 12);
    }
  },
  detail: (g) => {
    // Maschen: je Reihe eine Kette aus V
    const n = 7;
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
      const u = (i + 0.5) / ROWS, v = (k + 0.5 + s * 0.2) / n, p = sole(u, v);
      if (Math.abs(p[2]) > WAY) continue;
      stitch(g, [p[0], p[1] + 0.075, p[2]], [0.9, -s * 0.44], 0.4, 0.085, YARN[i % YARN.length]!, { snow: 0.35 });
    }
    // Maschen auf den Nadeln: Schlaufen um das Metall
    for (const s of [-1, 1]) for (let i = 0; i < ROWS; i++) {
      const x = -HALF + ((i + 0.5) / ROWS) * 2 * HALF, z = s * (WAY + 0.2);
      strand(g, Array.from({ length: 7 }, (_, k) => { const a = -2.3 + (k / 6) * 3.9; const up = [0, Math.cos(a), s * Math.sin(a)] as const; return [[x + (k / 6 - 0.5) * 0.1, NY + up[1] * (R + 0.03), z + up[2] * (R + 0.03)], up] as const; }), 0.12, YARN[i % YARN.length]!, { snow: 0.3, low: [0, 0] });
    }
    // Handlauf aus Garn an Stecknadeln
    for (const s of [-1, 1]) {
      const z = s * (WAY + 0.2), pts: V3[] = [];
      for (let i = 0; i <= 6; i++) {
        const x = -HALF + 0.3 + i * ((2 * HALF - 0.6) / 6);
        g.cyl(0.03, 0.03, 0.95, x, NY + R - 0.05, z, C.stahl, DRY, 5);
        g.ball(0.1, x, NY + R + 0.93, z, [C.senf, C.garnrot, C.petrolHell][i % 3]!, { snow: 0.5 }, 8);
        if (i) for (let k = 1; k < 4; k++) pts.push([x - (1 - k / 4) * 2.1, NY + 0.95 - Math.sin((k / 4) * Math.PI) * 0.13, z]);
        pts.push([x, NY + 0.98, z]);
      }
      tube(g, pts, 0.045, s > 0 ? C.garnrot : C.petrol, { sides: 5, ply: 0.3, snow: 0.4 });
    }
    // Kissen: Nähte, Blatt, steckengebliebene Nadeln
    for (const s of [-1, 1]) g.at(s * CUSHION, 0, 0, 0, () => {
      for (const [, , a] of circle(8, 1, 0.39)) strand(g, [0.25, 0.6, 0.95, 1.3, 1.6].map((b) => { const up = [Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)] as const; return [[up[0] * 1.38, -0.35 + up[1] * 1.036, up[2] * 1.92], up] as const; }), 0.05, s > 0 ? 0x86231d : 0x2a5237, { snow: 0.2 });
      for (const [x, z, c] of [[0.5, 1.35, C.senf], [-0.35, 1.5, C.creme], [0.3, -1.5, C.petrolHell], [0.75, -1.3, C.rosa]] as const) { g.beam([x * s, 0.15, z], [x * s * 1.3, 0.95, z * 1.18], 0.022, C.stahl, DRY); g.ball(0.09, x * s * 1.3, 0.98, z * 1.18, c, { snow: 0.4 }, 7); }
      for (let i = 0; i < 4; i++) g.box(0.03, 0.03, 1.86, -0.55 + i * 0.37, 0.69, 0, C.holz, DRY);
    });
    for (const s of [-1, 1]) turn(g, [[0.3, 2.98], [0.2, 3.12], [0, 3.16]], s * (HALF + 0.35), 0, s * 1.85, C.eisen, { seg: 10, snow: 0.8 });
    // Der Faden läuft noch zum Knäuel im Ufergras
    tube(g, [[-HALF + 0.4, 0.75, -WAY], [-HALF - 0.1, 0.2, -1.9], [-HALF - 0.9, 0.08, -2.15], [-HALF - 1.6, 0.1, -2.0], [-HALF - 2.1, 0.2, -1.75]], 0.045, C.heide, { sides: 5, ply: 0.3, snow: 0.2 });
    g.at(-HALF - 2.35, 0.32, -1.6, 0, () => { for (const [ax, ay] of [[0, 0], [1, 0.4], [0.5, 1.2], [1.5, 0.9]] as const) for (let k = -2; k <= 2; k++) tube(g, circle(12, Math.sqrt(0.4 ** 2 - (k * 0.12) ** 2)).map(([x, z]) => { const y = k * 0.12, c = Math.cos(ax), s = Math.sin(ax), y1 = y * c - z * s, z1 = y * s + z * c; return [x * Math.cos(ay) + z1 * Math.sin(ay), y1, -x * Math.sin(ay) + z1 * Math.cos(ay)] as const; }), 0.06, C.heide, { closed: true, sides: 4, snow: 0.2 }); });
  },
  parts: [],
  pose: () => ({}),
  lamps: [-1, 1].map((s) => ({ x: s * (HALF + 0.35), y: 2.85, z: s * 1.85, r: 5, color: C.warm, power: 0.6 })),
  windows: [],
  signs: [{ text: '3½', w: 0.62, h: 0.42, o: { bg: '#b5362e', fg: '#fff7e2', border: '' }, at: [HALF + 1.5, 0.95, WAY + 0.2 + R + 0.03], ry: 0 }],
  smokes: [],
};
