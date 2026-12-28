import type { Model } from '../../model.ts';
import { C, DRY, TAU, circle, disc, dust, lantern, sackDown, sheet, tube, turn } from './kit.ts';
import type { MuehlenState } from './zustand.ts';

/** Windtafel im Mühlenhof: Wanda führt Buch darüber, wie sich der Wind benimmt. Der Zeiger folgt `wind`. */
export const windtafel: Model<MuehlenState> = {
  name: 'Windtafel',
  area: { x0: -1.6, x1: 1.6, z0: -0.5, z1: 0.9, top: 4.8 },
  base: (g) => {
    for (const s of [-1, 1]) g.beam([s * 0.95, 0, 0], [s * 0.7, 3.1, 0], 0.09, C.holzDunkel, { snow: 0.3 });
    turn(g, [[1.35, 0], [1.42, 0.08], [1.35, 0.16], [0, 0.16]], 0, 2.35, -0.08, C.holz, { rx: Math.PI / 2, seg: 28, snow: 0.6 });
    // Drei Felder über den oberen Halbkreis: faul, brauchbar, frech
    for (const [a, b, c] of [[0, 0.24, C.petrolHell], [0.24, 0.66, C.senf], [0.66, 1, C.garnrot]] as const) {
      sheet(g, 10, 1, (u, v) => { const w = Math.PI * (1 - (a + (b - a) * u)), r = 1.24 - v * 0.62; return [Math.cos(w) * r, 2.4 + Math.sin(w) * r, 0.1]; }, c, { snow: 0, back: c });
    }
    g.box(2.3, 0.5, 0.06, 0, 1.62, 0.08, C.holzDunkel, { snow: 0.3 });
    // Windsack: eine einzelne Socke, siehe Teil
    g.cyl(0.05, 0.05, 1.5, 0, 3.1, -0.12, C.stahl, DRY, 6);
    g.ball(0.12, 0, 4.62, -0.12, C.garnrot, { snow: 0.5 }, 8);
    lantern(g, 1.25, 0, 0.45, false);
  },
  detail: (g) => {
    for (let i = 0; i <= 10; i++) { const w = Math.PI * (1 - i / 10); g.box(0.03, i % 5 ? 0.12 : 0.2, 0.02, Math.cos(w) * 1.14, 2.4 + Math.sin(w) * 1.14 - 0.08, 0.123, C.tinte, { rz: w - Math.PI / 2, snow: 0 }); }
    for (const [x, y, a] of circle(8, 1.33)) if (y > -0.2) g.ball(0.05, x, 2.4 + y, 0.12, C.messing, { snow: 0, sz: 0.5 + a * 0 }, 6);
    // Gesichter: gähnt, nickt, streckt die Zunge heraus
    for (const [x, y, m] of [[-0.86, 0.36, 0], [0.1, 0.94, 1], [0.86, 0.4, 2]] as const) {
      disc(g, 0.17, x, 2.4 + y, 0.13, C.creme, { rx: Math.PI / 2, seg: 12, snow: 0 });
      for (const s of [-1, 1]) if (m) g.ball(0.022, x + s * 0.06, 2.44 + y, 0.14, C.tinte, DRY, 5); else g.box(0.06, 0.016, 0.01, x + s * 0.065, 2.44 + y, 0.14, C.tinte, DRY);
      if (m === 0) g.ball(0.05, x, 2.35 + y, 0.135, C.tinte, { sz: 0.2, snow: 0 }, 7);
      if (m === 1) tube(g, [[x - 0.07, 2.37 + y, 0.14], [x, 2.33 + y, 0.14], [x + 0.07, 2.37 + y, 0.14]], 0.012, C.tinte, { sides: 3, snow: 0 });
      if (m === 2) { g.box(0.12, 0.018, 0.01, x, 2.355 + y, 0.14, C.tinte, DRY); g.box(0.06, 0.08, 0.02, x + 0.01, 2.275 + y, 0.14, C.rosa, DRY); }
    }
    // Strichliste mit Kreide, Kreide am Faden
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) g.box(0.022, 0.13, 0.01, -1 + i * 0.075 + Math.floor(i / 5) * 0.09, 1.9 - r * 0.2 - 0.02, 0.115, C.creme, { rz: i % 5 === 4 ? 1 : 0.06, snow: 0 });
    tube(g, [[1.05, 1.66, 0.12], [1.12, 1.35, 0.16], [1.1, 1.1, 0.14]], 0.012, C.seil, { sides: 3, snow: 0 });
    g.cyl(0.035, 0.035, 0.18, 1.1, 0.94, 0.14, C.mehl, DRY, 6);
    lantern(g, 1.25, 0, 0.45, true);
  },
  parts: [
    { name: 'tafel-zeiger', at: [0, 2.4, 0.17], draw: (g) => { g.box(0.07, 1.02, 0.03, 0, -0.08, 0, C.tinte, DRY); g.cone(0.12, 0.24, 0, 0.88, 0.015, C.tinte, { sz: 0.25, snow: 0 }, 6); turn(g, [[0.14, 0], [0.15, 0.05], [0.09, 0.08], [0, 0.06]], 0, 0, 0.02, C.creme, { rx: Math.PI / 2, seg: 12, snow: 0 }); } },
    { name: 'tafel-socke', at: [0, 4.42, -0.12], draw: (g) => {
      g.torus(0.2, 0.035, 0.1, 0, 0, C.creme, { ry: Math.PI / 2, snow: 0 });
      sheet(g, 8, 10, (u, v) => { const a = u * TAU, r = 0.2 - v * 0.05 + (v > 0.6 ? 0.03 : 0), bend = Math.max(0, v - 0.55); return [0.1 + v * 1.15, Math.cos(a) * r * (1 - 0.8 * Math.max(0, v - 0.85) / 0.15) - bend * 0.9, Math.sin(a) * r * (1 - 0.8 * Math.max(0, v - 0.85) / 0.15)]; }, 0xffffff, { snow: 0, paint: (_i, j) => (j === 0 || j === 9 ? C.creme : j % 3 === 1 ? C.creme : C.garnrot), back: C.garnrot });
    } },
  ],
  pose: (s) => ({
    'tafel-zeiger': { rz: Math.PI / 2 - Math.min(1, Math.max(0, s.wind)) * Math.PI },
    // Bei Flaute hängt die Socke, bei Sturm steht sie waagrecht.
    'tafel-socke': { rz: -1.35 * (1 - Math.min(1, s.wind * 1.6)) + Math.sin(s.turn[0] * 1.3) * 0.06, ry: Math.sin(s.turn[1] * 0.7) * 0.2 },
  }),
  lamps: [{ x: 1.25, y: 0.3, z: 0.65, r: 3.6, color: C.warm, power: 0.5 }],
  windows: [],
  signs: [{ text: 'faul   brauchbar   frech', w: 2.2, h: 0.24, o: { bg: '#f1e4c8', fg: '#3b2f2a', border: '' }, at: [0, 1.36, 0.1], ry: 0 }],
  smokes: [],
};

/** Wandas Sackkarren auf zwei Knöpfen: fährt um 12 Uhr zum Mehlsteg. Griff nach −z, `roll` ist der gefahrene Weg. */
export const KARREN = { seats: 6, /** Hände: Höhe und Abstand hinter der Achse */ grip: [1.0, -1.75] } as const;
export const sackkarren: Model<{ readonly roll: number; /** 0…1 */ readonly load: number }> = {
  name: 'Sackkarren',
  area: { x0: -0.95, x1: 0.95, z0: -2, z1: 1.7, top: 1.8 },
  base: (g) => {
    g.box(1.17, 0.1, 2.24, 0, 0.63, 0.35, C.holzHell, { snow: 0.3 });
    for (const s of [-1, 1]) { g.box(0.07, 0.34, 2.3, s * 0.62, 0.62, 0.35, C.petrol, { snow: 0.4 }); g.beam([s * 0.5, 0.66, -0.7], [s * 0.36, 1.0, -1.8], 0.05, C.holz, DRY); }
    g.box(1.25, 0.34, 0.07, 0, 0.62, 1.48, C.petrol, { snow: 0.4 });
  },
  detail: (g) => {
    g.beam([-0.4, 1.0, -1.75], [0.4, 1.0, -1.75], 0.05, C.garnrot, DRY);
    for (let i = 0; i < 5; i++) g.box(0.02, 0.015, 2.2, -0.48 + i * 0.24, 0.72, 0.35, C.holzDunkel, DRY);
    for (const s of [-1, 1]) for (const z of [-0.5, 0.35, 1.2]) g.ball(0.045, s * 0.66, 0.8, z, C.messing, DRY, 5);
    for (const s of [-1, 1]) g.beam([s * 0.42, 0.64, 1.1], [s * 0.42, 0.02, 1.15], 0.04, C.holz, DRY);
    dust(g, 0.35, 0.1, 0.735, -0.4, { seed: 4, floor: C.holzHell });
  },
  parts: [
    { name: 'karren-rad', at: [0, 0.55, 0], draw: (g) => {
      g.cyl(0.05, 0.05, 1.6, 0, -0.8, 0, C.stahl, { rz: Math.PI / 2, snow: 0 }, 6);
      for (const s of [-1, 1]) { turn(g, [[0, -0.05], [0.5, -0.05], [0.55, 0], [0.5, 0.08], [0.36, 0.03], [0, 0.03]], s * 0.76, 0, 0, C.garnrot, { rz: -s * Math.PI / 2, seg: 20, snow: 0 }); for (const [y, z] of circle(4, 0.15, 0.785)) g.ball(0.05, s * 0.8, y, z, C.tinte, { sx: 0.4, snow: 0 }, 6); }
    } },
    ...[1, 2, 3].map((n) => ({ name: `karren-last${n}`, at: [0, 0.72, 0] as const, draw: (g: Parameters<Model['base']>[0]) => { for (const [y, z] of ([[0, -0.35], [0, 0.35], [0, 1.02], [0.42, 0], [0.42, 0.68], [0.84, 0.35]] as const).slice(0, n * 2)) sackDown(g, 0, y, z, z * 0.1, true); } })),
  ],
  pose: (s) => ({ 'karren-rad': { rx: s.roll / 0.55 }, ...Object.fromEntries([1, 2, 3].map((k) => [`karren-last${k}`, { show: k === Math.ceil(s.load * 3 - 1e-6) }])) }),
  lamps: [], windows: [], signs: [], smokes: [],
};
