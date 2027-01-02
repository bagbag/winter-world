import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { Model, Pose } from '../../model.ts';
import { BODEN } from './haltungen.ts';
import { C, DRY, bild, dreh, kreis, platte, zug, type P2 } from './kit.ts';

/** Dose Fisch am Flaschenzug. Er hebt sie vom Ladeplatz über die Tischkante und setzt sie auf den Rahmen. */
export const REICH = 7.6;
const HOCH = 6.7, MAST = 5.6, RUHE = 1.62, ABLAGE = 0.36, FREI = 2.3, L = 2.75, T = 1.85, DH = 1.5;
export type KranState = { /** 0 am Ladeplatz … 1 auf dem Rahmen abgesetzt */ readonly fahrt: number; /** 0 am Haken … 1 ausgehängt, Ausleger zurückgeschwenkt */ readonly los: number; /** 0…3 */ readonly fische: number };
const oval = (a: number, b: number, n = 28): P2[] => Array.from({ length: n }, (_, i) => {
  const w = (i / n) * TAU, q = (Math.abs(Math.cos(w)) ** 3.4 + Math.abs(Math.sin(w)) ** 3.4) ** (-1 / 3.4);
  return [Math.cos(w) * a * q, Math.sin(w) * b * q];
});
const FISCHE = [-1.1, 0, 1.1] as const;

export const fischkran: Model<KranState> = {
  name: 'Fischdose am Flaschenzug',
  area: { x0: -2, x1: REICH + 3, z0: -2.6, z1: REICH + 2, top: 7.6 },
  base: (g) => {
    // Grundplatte, Mast aus einem Bananenstecker
    g.box(3.2, 0.34, 3.4, 0, 0, -0.1, C.holz, { snow: 0.6 });
    g.add(dreh([[0.62, 0.3], [0.62, 0.7], [0.5, 0.95], [0.46, 3.1], [0.34, 3.3], [0.24, 3.4], [0.24, MAST]], 14), 0, 0, 0, 1, 1, 1, C.rot, DRY);
    g.cyl(0.25, 0.25, MAST - 3.3, 0, 3.35, 0, C.messing, DRY, 12);
    // Ladeplatz
    platte(g, oval(3.1, 2.15), ABLAGE - 0.02, REICH * Math.sin(RUHE), 0, REICH * Math.cos(RUHE), C.platineHell, { snow: 0.25 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.cyl(0.13, 0.13, 0.08, s * 1.3, 0.34, -0.1 + t * 1.4, C.stahl, { snow: 0.3 }, 6);
    for (let i = 0; i < 4; i++) g.torus(0.49, 0.05, 0, 1.2 + i * 0.42, 0, 0x9c211c, { rx: Math.PI / 2, snow: 0 });
    // Bock der Winde
    for (const s of [-1, 1]) {
      g.beam([s * 0.86, 0.34, -1.85], [s * 0.86, 1.3, -1.25], 0.07, C.eisen, DRY);
      g.beam([s * 0.86, 0.34, -0.7], [s * 0.86, 1.3, -1.25], 0.07, C.eisen, DRY);
    }
    // Gestapelte Reserve und ein Eimer mit Wasser für danach
    for (let i = 0; i < 4; i++) g.add(roundTin(), -1.25, 0.34 + i * 0.26, 0.95, 0.52, 1, 0.36, [C.blau, 0xf0b93a, C.blau, C.rot][i]!, { snow: i === 3 ? 0.6 : 0, ry: i * 0.12 });
    // Schutzgeländer an der Kante
    for (const x of [-1.5, 1.5]) g.cyl(0.05, 0.05, 1.1, x, 0.34, 1.5, C.stahl, DRY, 7);
    for (const y of [0.9, 1.4]) g.beam([-1.5, y, 1.5], [1.5, y, 1.5], 0.035, y > 1 ? C.rot : C.creme, DRY);
    // Aufgemalter Umriss auf dem Ladeplatz
    platte(g, oval(L + 0.12, T + 0.12), 0.015, REICH * Math.sin(RUHE), ABLAGE - 0.01, REICH * Math.cos(RUHE), C.creme, { snow: 0.05 }, [oval(L, T)]);
  },
  parts: [
    {
      name: 'ausleger', at: [0, MAST, 0],
      draw: (g) => {
        const tip = HOCH - MAST;
        g.cyl(0.42, 0.42, 0.3, 0, -0.1, 0, C.schwarz, DRY, 14);
        g.alsGanzes(0.55, () => {
          for (const s of [-1, 1]) {
            g.beam([s * 0.3, 0.1, -1.7], [s * 0.12, tip, REICH], 0.09, C.kupfer, { snow: 0.3 });
            g.beam([s * 0.3, 0.95, -0.2], [s * 0.12, tip + 0.12, REICH - 0.2], 0.05, C.kupfer, DRY);
          }
          for (let i = 0; i < 9; i++) {
            const a = i / 9, z = -0.1 + a * (REICH - 0.6), u = 0.32 + a * (tip - 0.24), o = 0.96 + a * (tip - 0.85);
            for (const s of [-1, 1]) g.beam([s * (0.27 - a * 0.14), i % 2 ? u : o, z], [s * (0.26 - a * 0.14), i % 2 ? o : u, z + 0.8], 0.032, C.kupfer, DRY);
            g.beam([-0.27 + a * 0.14, u - 0.05, z], [0.27 - a * 0.14, u - 0.05, z], 0.03, C.kupfer, DRY);
          }
        });
        // Umlenkrolle: ein Zahnrädchen; Gegengewicht: eine Sechskantmutter
        const o = { rz: Math.PI / 2, snow: 0 };
        g.cyl(0.34, 0.34, 0.16, 0, tip - 0.08, REICH, C.messing, o, 16);
        for (let i = 0; i < 12; i++) g.box(0.14, 0.1, 0.09, 0, tip + Math.sin((i / 12) * TAU) * 0.38 - 0.05, REICH + Math.cos((i / 12) * TAU) * 0.38, C.messing, { rx: -(i / 12) * TAU, snow: 0 });
        g.cyl(0.62, 0.62, 0.55, 0, -0.62, -1.7, C.stahl, { snow: 0.3 }, 6);
        g.cyl(0.3, 0.3, 0.02, 0, -0.06, -1.7, C.schwarz, DRY, 14);
      },
    },
    {
      name: 'trommel', at: [0, 1.32, -1.25],
      draw: (g) => {
        // Lötzinnrolle als Winde
        const o = { rz: Math.PI / 2, snow: 0 };
        for (const s of [-1, 1]) g.cyl(0.66, 0.66, 0.1, s * 0.66, -0.05, 0, 0x35506b, o, 20);
        g.cyl(0.42, 0.42, 1.25, 0, -0.62, 0, 0xc9d0d6, o, 16);
        for (let i = 0; i < 11; i++) g.torus(0.44, 0.05, -0.55 + i * 0.11, 0, 0, 0xdde3e8, { ry: Math.PI / 2, snow: 0 });
        g.beam([0.7, 0, 0], [1.1, 0, 0], 0.05, C.eisen, DRY);
        g.beam([1.1, 0, 0], [1.1, 0.5, 0], 0.05, C.eisen, DRY);
        g.beam([1.1, 0.5, 0], [1.42, 0.5, 0], 0.075, C.holz, DRY);
      },
    },
    { name: 'seil', at: [0, 0, 0], draw: (g) => void g.cyl(0.028, 0.028, 1, 0, -1, 0, C.creme, DRY, 5) },
    { name: 'zugseil', at: [0, 1.7, -1.1], draw: (g) => void g.beam([0, 0, 0], [0, MAST + 0.75 - 1.7, 0.75], 0.025, C.creme, DRY) },
    {
      name: 'haken', at: [0, 0, 0],
      draw: (g) => {
        g.box(0.26, 0.4, 0.16, 0, -0.4, 0, 0xf0b93a, DRY);
        zug(g, [[0, -0.4, 0], [0, -0.6, 0], [0.12, -0.72, 0], [0.05, -0.86, 0], [-0.1, -0.8, 0]], 0.04, C.eisen);
      },
    },
    {
      name: 'gehänge', at: [0, 0, 0],
      draw: (g) => {
        for (const s of [-1, 1]) for (const t of [-1, 1]) g.beam([0, FREI, 0], [s * (L - 0.55), DH, t * (T - 0.2)], 0.025, C.rot, DRY);
      },
    },
    {
      name: 'dose', at: [0, 0, 0],
      draw: (g) => {
        platte(g, oval(L - 0.006, T - 0.006), 0.1, 0, 0.02, 0, C.stahl, DRY);
        platte(g, oval(L, T), DH - 0.1, 0, 0.06, 0, 0x2f6ea8, DRY, [oval(L - 0.1, T - 0.1)]);
        for (const y of [0, DH - 0.09]) platte(g, oval(L + 0.07, T + 0.07), 0.13, 0, y, 0, C.stahl, { snow: 0 }, [oval(L - 0.12, T - 0.12)]);
        platte(g, oval(L - 0.1, T - 0.1), 0.02, 0, 0.72, 0, 0xe2b45a, DRY);
        // Bild auf der Banderole
        for (const s of [0, Math.PI]) g.at(0, 0.72, 0, s, () => {
          bild(g, kreis(0.95, 0, 0, 22, 0.46), 0, 0, T + 0.02, C.creme);
          bild(g, kreis(0.5, 0.08, 0, 16, 0.22), 0, 0, T + 0.03, C.blau);
          bild(g, [[-0.32, 0], [-0.72, 0.24], [-0.6, 0], [-0.72, -0.24]].reverse() as unknown as P2[], 0, 0, T + 0.03, C.blau);
          bild(g, kreis(0.05, 0.34, 0.05, 8), 0, 0, T + 0.04, C.creme);
        });
        // Aufgerollter Deckel mit Schlüssel
        g.cyl(0.34, 0.34, 2 * T - 0.9, -L + 0.45, DH - T + 0.85, 0, C.stahl, { rx: Math.PI / 2, snow: 0 }, 14);
        g.cyl(0.24, 0.24, 2 * T - 0.86, -L + 0.45, DH - T + 0.87, 0, 0xe3b04a, { rx: Math.PI / 2, snow: 0 }, 12);
        g.beam([-L + 0.45, DH + 0.42, -T], [-L + 0.45, DH + 0.42, T + 0.55], 0.05, C.eisen, DRY);
        g.torus(0.24, 0.05, -L + 0.45, DH + 0.42, T + 0.72, C.eisen, { ry: Math.PI / 2, snow: 0 });
      },
    },
    ...FISCHE.map((z, i) => ({
      name: `fisch${i}`, at: [0, 0, 0] as const,
      draw: (g: Parameters<Model['base']>[0]) => {
        const c = [0x9fb6c6, 0x8aa6bb, 0xa9bfcc][i]!, y = 0.92;
        g.ball(1, 0.25, y, z, c, { sx: 1.7, sy: 0.34, sz: 0.46, snow: 0 }, 16);
        g.ball(1, 0.25, y - 0.05, z, 0xe8eef0, { sx: 1.62, sy: 0.32, sz: 0.48, snow: 0 }, 14);
        platte(g, [[0, 0], [-0.85, 0.42], [-0.62, 0], [-0.85, -0.42]], 0.08, -1.25, y, z, c, DRY);
        platte(g, [[0.3, 0], [-0.35, 0], [-0.15, 0.3]], 0.05, 0.2, y + 0.27, z - 0.1, 0x6f8ea6, { snow: 0 });
        for (const s of [-1, 1]) g.ball(0.085, 1.42, y + 0.17, z + s * 0.2, C.schwarz, DRY, 8);
        for (let k = 0; k < 4; k++) g.beam([0.7 - k * 0.42, y + 0.3, z - 0.18], [0.62 - k * 0.42, y + 0.3, z + 0.18], 0.028, 0x6f8ea6, DRY);
      },
    })),
  ],
  pose: ({ fahrt, los, fische }) => {
    const f = clamp(fahrt), w = RUHE * (1 - smooth(0.22, 0.55, f) * (1 - smooth(0.25, 1, los)));
    const wo = RUHE * (1 - smooth(0.22, 0.55, f)), oben = 1.9;
    const y = f < 0.55 ? lerp(ABLAGE, oben, smooth(0, 0.2, f)) : lerp(oben, -BODEN + 0.02, smooth(0.57, 1, f));
    const x = Math.sin(wo) * REICH, z = Math.cos(wo) * REICH, kx = Math.sin(w) * REICH, kz = Math.cos(w) * REICH;
    const hy = lerp(y + FREI + 0.78, 5.1, smooth(0, 0.22, los)), an = los < 0.02;
    const ding: Pose = { x, y, z, ry: wo - 0 };
    return {
      ausleger: { ry: w }, trommel: { rx: (y - ABLAGE) * 2.2 }, zugseil: {},
      seil: { x: kx, y: HOCH - 0.3, z: kz, sy: Math.max(0.05, HOCH - 0.3 - hy) }, haken: { x: kx, y: hy, z: kz, ry: w }, gehänge: { ...ding, show: an },
      dose: ding, ...Object.fromEntries(FISCHE.map((_, i) => [`fisch${i}`, { ...ding, show: fische > i }])),
    };
  },
  lamps: [{ x: 0, y: 3, z: 1.6, r: 4, color: 0xffb765, power: 0.5 }],
  windows: [], smokes: [],
  signs: [{ text: 'FISCH', w: 1.3, h: 0.42, o: { bg: '#3f78b8', fg: '#f5ecd8', px: 128 }, at: [0, 1.15, 1.56], ry: 0 }],
};
function roundTin() {
  return dreh([[0, 0], [1, 0], [1.04, 0.03], [1, 0.05], [1, 0.2], [1.04, 0.23], [1, 0.25], [0, 0.25]], 18);
}
