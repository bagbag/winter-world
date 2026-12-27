import type { Geo } from '../../view/geo.ts';
import { fbm } from '../../core/math.ts';
import { HUE, dot, hoop, lampAt, line, match, moving, nothing, patch, ring, seat, sheet, slat, turn, type V3, area } from './kit.ts';
import { anchor, barrel, coil, sack } from './clutter.ts';

/*
 * Sandwinde: Dreibein aus Buntstiften über einem Schacht aus einer Klebebandrolle, ein Fingerhut fördert den Glassand.
 * Kurbelseite nach +x, Rutsche und Sandhaufen nach −x. Boden bei y = 0, der Förderer verschwindet im Schacht.
 */
const APEX: V3 = [0, 8.1, 0], WHEEL_Y = 7.05, DRUM: V3 = [3.7, 1.25, 0], DRUM_R = 0.42;
const LEGS = [[3.1, HUE.paper], [-1.05, HUE.band], [1.05, HUE.glass]] as const;
const tilted = (g: Geo, a: number, color: number): void => {
  // Buntstift schräg: unten der Schaft, oben über dem Garnbund die Spitze
  const foot: V3 = [Math.sin(a) * 2.95, 0, Math.cos(a) * 2.95], k = 1.09;
  const p = (t: number): V3 => [foot[0] * (1 - t), APEX[1] * t, foot[2] * (1 - t)];
  g.beam(p(0), p(0.06), 0.235, HUE.salt, { snow: 0 });
  g.beam(p(0.06), p(0.1), 0.24, HUE.brass, { snow: 0 });
  g.beam(p(0.1), p(k - 0.07), 0.225, color, { snow: 0.7 });
  g.beam(p(k - 0.07), p(k - 0.045), 0.17, 0xe8c795, { snow: 0.2 });
  g.beam(p(k - 0.045), p(k - 0.02), 0.11, 0xe8c795, { snow: 0.2 });
  g.beam(p(k - 0.02), p(k), 0.05, color, { snow: 0 });
};
const heapAt = (r: number, h: number, seed: number) => (u: number, v: number): V3 => {
  const a = u * Math.PI * 2, q = v * r * (0.86 + 0.3 * fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 + seed, 2));
  return [Math.cos(a) * q, h * (1 - v) ** 1.25 * (0.94 + 0.12 * Math.sin(a * 5 + v * 9)) - (v === 1 ? 0.12 : 0), Math.sin(a) * q];
};
/** Glassand, funkelt leicht */
export const sandHeap = (g: Geo, x: number, z: number, r: number, h: number, near: boolean): void => g.at(x, 0, z, 0, () => {
  if (!near) sheet(g, `haufen${r}/${h}`, 26, 7, heapAt(r, h, r * 3), HUE.sand, { snow: 0.12 });
  else for (let i = 0; i < 26; i++) { const p = heapAt(r, h, r * 3)((i * 0.381) % 1, (1 + (i % 5)) / 7); g.ball(0.045, p[0], p[1] + 0.01, p[2], i % 3 ? 0xf7e9c2 : HUE.glass, { snow: 0, glow: 0.35 }, 4); }
});
const base = (g: Geo): void => {
  // Klebebandrolle als Brunnenring, innen Pappe
  turn(g, [[1.3, 0], [1.62, 0], [1.66, 0.06], [1.66, 0.74], [1.62, 0.8], [1.24, 0.8], [1.18, 0.76], [1.18, 0.02]], 0, 0, 0, 0xd9b36a, { seg: 32, snow: 0.6 });
  turn(g, [[1.18, 0.04], [0, 0.04]], 0, 0, 0, 0x2b2620, { seg: 24, snow: 0 });
  LEGS.forEach(([a, c]) => tilted(g, a, c));
  turn(g, [[0.36, APEX[1] - 0.42], [0.42, APEX[1] - 0.3], [0.42, APEX[1] + 0.02], [0.3, APEX[1] + 0.12]], 0, 0, 0, HUE.band, { seg: 14, soft: true });
  // Hängebock der Umlenkrolle
  for (const s of [-1, 1]) g.box(0.4, 1.0, 0.05, 0.12, WHEEL_Y - 0.2, s * 0.17, HUE.iron, { snow: 0.2 });
  // Windenbock
  g.box(1.7, 0.14, 2.3, DRUM[0], 0, 0, HUE.woodDark);
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.beam([DRUM[0] + k * 0.62, 0.1, s * 0.78], [DRUM[0], DRUM[1] + 0.1, s * 0.78], 0.09, HUE.wood);
  // Zugseil als Tangente von der Rolle zur Trommel, Lampe am grünen Stift
  const dx = DRUM[0] - 0.12, dy = DRUM[1] - WHEEL_Y, l = Math.hypot(dx, dy), n = [-dy / l, dx / l] as const;
  g.beam([0.12 + n[0] * 0.32, WHEEL_Y + n[1] * 0.32, 0], [DRUM[0] + n[0] * DRUM_R, DRUM[1] + n[1] * DRUM_R, 0], 0.025, HUE.rope, { snow: 0 });
  g.ball(0.17, 1.02, 4.9, 1.2, 0xffd08a, { glow: 4, snow: 0 }, 8);
  g.cone(0.3, 0.2, 1.02, 5.0, 1.2, HUE.glass, {}, 10);
  // Rutsche aus halbem Trinkhalm, auf Stützen
  sheet(g, 'rutsche', 8, 6, (u, v) => { const a = Math.PI * (1 + u), t = v; return [-1.55 - t * 2.5, 1.55 - t * 0.55 + Math.sin(a) * 0.3 + 0.3, Math.cos(a) * 0.32]; }, HUE.flour, { both: true, snow: 0.2, tint: (_u, v) => (Math.round(v * 6) % 2 ? 0.55 : 1) });
  match(g, [-1.9, 0, -0.5], [-1.9, 1.5, -0.3], 0.06, HUE.wood, false);
  match(g, [-1.9, 0, 0.5], [-1.9, 1.5, 0.3], 0.06, HUE.wood, false);
  match(g, [-3.5, 0, -0.45], [-3.5, 1.15, -0.3], 0.06, HUE.wood, false);
  match(g, [-3.5, 0, 0.45], [-3.5, 1.15, 0.3], 0.06, HUE.wood, false);
  sandHeap(g, -5.3, 0, 1.9, 1.35, false);
  sandHeap(g, -2.6, -3.2, 1.2, 0.7, false);
  // Schubkarre aus einer Streichholzlade
  g.at(-4.2, 0, 2.7, -0.7, () => {
    sheet(g, 'karre', 4, 1, (u, v) => { const [x, z] = [[-0.42, -0.6], [0.42, -0.6], [0.42, 0.6], [-0.42, 0.6], [-0.42, -0.6]][Math.round(u * 4)] as [number, number]; const k = 0.8 + 0.2 * v; return [x * k, 0.42 + v * 0.42, z * k]; }, HUE.paper, { both: true, snow: 0.3 });
    g.box(0.68, 0.04, 0.96, 0, 0.42, 0, HUE.card);
    g.ball(0.36, 0, 0.66, 0, HUE.sand, { sy: 0.7, sz: 1.35, snow: 0.1 }, 10);
    turn(g, [[0, -0.05], [0.24, -0.05], [0.27, 0], [0.24, 0.05], [0, 0.05]], 0, 0.27, 0.75, HUE.band, { rz: Math.PI / 2, seg: 14 });
    for (const s of [-1, 1]) { g.beam([s * 0.3, 0.42, 0.75], [s * 0.36, 0.6, -1.25], 0.04, HUE.wood); g.beam([s * 0.32, 0, -0.5], [s * 0.32, 0.46, -0.45], 0.035, HUE.wood); }
  });
};
const detail = (g: Geo): void => {
  for (const y of [0.18, 0.32, 0.46, 0.6]) hoop(g, 1.655, 0.018, 0, y, 0, 0xb88f45, { seg: 32, snow: 0 });
  for (const r of [1.3, 1.42, 1.54]) hoop(g, r, 0.012, 0, 0.8, 0, 0xb88f45, { seg: 32, snow: 0 });
  // Garnbund: Windungen und Schleife
  for (const y of [-0.3, -0.2, -0.1, 0]) hoop(g, 0.42, 0.045, 0, APEX[1] + y, 0, 0xcf3e36, { seg: 14, snow: 0 });
  for (const s of [-1, 1]) line(g, [[0, APEX[1] - 0.15, 0.44], [s * 0.35, APEX[1] + 0.05, 0.5], [s * 0.4, APEX[1] - 0.2, 0.5], [0, APEX[1] - 0.15, 0.46], [s * 0.22, APEX[1] - 0.65, 0.55]], 0.035, HUE.band, { snow: 0 });
  // Messlatte am Schacht, Teesieb zum Sieben, Schaufel
  slat(g, 1.5, 0.22, 0.06, 0.6, 0.75, 1.62, HUE.rule, { rz: Math.PI / 2, snow: 0.2 });
  for (let i = 0; i < 9; i++) patch(g, i % 2 ? 0.07 : 0.12, 0.022, 0.67 - (i % 2 ? 0 : 0.025), 0.25 + i * 0.125, 1.665, HUE.ink);
  g.at(-1.7, 0, 3.5, 0.4, () => {
    for (const [x, z] of ring(3, 0.5)) match(g, [x * 1.15, 0, z * 1.15], [x * 0.85, 0.85, z * 0.85], 0.045, HUE.wood, false);
    hoop(g, 0.52, 0.05, 0, 0.88, 0, HUE.steel, { seg: 18, snow: 0.2 });
    turn(g, [[0, 0.52], [0.3, 0.58], [0.5, 0.86]], 0, 0, 0, HUE.steel, { seg: 18, snow: 0 });
    turn(g, [[0.47, 0.84], [0.3, 0.9], [0, 0.96]], 0, 0, 0, HUE.sand, { seg: 16, snow: 0 });
    g.beam([0.5, 0.88, 0], [1.25, 0.95, 0], 0.04, HUE.woodDark);
    sandCone(g);
  });
  g.beam([-5.4, 1.15, 0.5], [-5.9, 2.2, 1.0], 0.04, HUE.wood);
  g.box(0.36, 0.42, 0.05, -5.33, 0.86, 0.43, HUE.steel, { rx: 0.42, ry: -0.78, snow: 0 });
  sandHeap(g, -5.3, 0, 1.9, 1.35, true);
  sandHeap(g, -2.6, -3.2, 1.2, 0.7, true);
  seat(g, (q) => { const s = sack(HUE.sand, HUE.glass); s.base(q); s.detail(q); }, [[2.6, 0, -2.6, 0.2], [3.6, 0, -2.7, -0.1], [3.1, 0.4, -2.65, 0.1], [4.6, 0, -2.5, 0.4]]);
  seat(g, (q) => { barrel.base(q); barrel.detail(q); }, [[5.3, 0, -1.5]]);
  seat(g, (q) => { coil.base(q); coil.detail(q); }, [[4.2, 0.02, 2.1]]);
  g.at(5.2, 0.05, 1.8, 0.7, () => { anchor.base(g); anchor.detail(g); });
  // Bohlenweg aus Eisstielen
  for (let i = 0; i < 7; i++) slat(g, 1.3, 0.34, 0.07, 1.1 + (i % 2) * 0.06, 0.03, 2.6 + i * 0.42, i % 2 ? 0xc79a62 : 0xd2a870, { rx: Math.PI / 2, ry: ((i * 37) % 10) * 0.012 - 0.05, snow: 0.3 });
};
const sandCone = (g: Geo): void => { g.cone(0.32, 0.26, 0, 0, 0, HUE.sand, { snow: 0.1 }, 12); };

/** `up`: 0 Fingerhut im Schacht, 1 oben an der Rutsche; `tip`: 0 aufrecht, 1 ausgekippt; `full`: Sand im Fingerhut */
export type WinchState = { readonly up: number; readonly tip: number; readonly full: boolean };
const LIFT = 3.3, RIM = 0.95;
export const sandWinch = moving<WinchState>({
  name: 'Sandwinde', area: area(-7.2, 5.7, -4.4, 5.3, 8.8),
  base, detail,
  parts: [
    {
      name: 'trommel', at: DRUM,
      base: (g) => {
        g.cyl(DRUM_R - 0.06, DRUM_R - 0.06, 1.2, 0, -0.6, 0, HUE.rope, { rx: Math.PI / 2, snow: 0 }, 16);
        for (const s of [-1, 1]) turn(g, [[0, -0.06], [0.72, -0.06], [0.76, 0], [0.72, 0.06], [0, 0.06]], 0, 0, s * 0.62, HUE.wood, { rx: Math.PI / 2, seg: 20, snow: 0 });
        g.beam([0, 0, -1.0], [0, 0, 1.25], 0.07, HUE.steel, { snow: 0 });
        g.beam([0, 0, 1.2], [0, 0.82, 1.2], 0.065, HUE.band, { snow: 0 });
        g.beam([0, 0.8, 1.2], [0, 0.8, 1.72], 0.08, HUE.wood, { snow: 0 });
        g.ball(0.12, 0, 0.8, 1.74, HUE.band, { snow: 0 }, 8);
      },
      detail: (g) => {
        for (let i = 0; i < 12; i++) hoop(g, DRUM_R - 0.05, 0.045, 0, 0, -0.5 + i * 0.091, HUE.rope, { rx: Math.PI / 2, seg: 14, snow: 0 });
        for (const s of [-1, 1]) for (const [x, y] of ring(4, 0.45)) g.cyl(0.1, 0.1, 0.02, x, y - 0.01, s * 0.69, HUE.ink, { rx: Math.PI / 2, snow: 0 }, 10);
      },
    },
    {
      name: 'rolle', at: [0.12, WHEEL_Y, 0],
      base: (g) => turn(g, [[0, -0.11], [0.42, -0.11], [0.3, 0], [0.42, 0.11], [0, 0.11]], 0, 0, 0, HUE.rule, { rx: Math.PI / 2, seg: 20, snow: 0 }),
      detail: (g) => { for (const s of [-1, 1] as const) for (const [x, y] of ring(4, 0.22)) dot(g, 0.06, x, y, s * 0.118, HUE.ink, { ry: s > 0 ? 0 : Math.PI }); },
    },
    {
      name: 'bügel', at: [-0.2, 0, 0],
      base: (g) => line(g, [[0, 0, -0.68], [0, 0.45, -0.45], [0, 0.65, 0], [0, 0.45, 0.45], [0, 0, 0.68]], 0.035, HUE.iron, { snow: 0 }),
      detail: nothing,
    },
    {
      // Hängt mit dem Rand im Bügel und kippt darin zur Rutsche.
      name: 'fingerhut', parent: 'bügel', at: [0, 0, 0],
      base: (g) => g.at(0, -RIM, 0, 0, () => {
        turn(g, [[0, 0], [0.3, 0.02], [0.42, 0.16], [0.56, 0.9], [0.62, 0.92], [0.62, 1.0], [0.55, 1.0]], 0, 0, 0, HUE.steel, { seg: 22, snow: 0 });
        turn(g, [[0.55, 1.0], [0.5, 0.82]], 0, 0, 0, 0x7d878d, { seg: 22, snow: 0 });
      }),
      detail: (g) => g.at(0, -RIM, 0, 0, () => { for (let k = 0; k < 48; k++) { const a = (k % 12) * 0.5236 + (Math.floor(k / 12) % 2) * 0.26, y = 0.28 + Math.floor(k / 12) * 0.15, r = 0.435 + (y - 0.16) * 0.189; dot(g, 0.038, Math.sin(a) * r, y, Math.cos(a) * r, 0x6d787e, { ry: a }); } }),
    },
    { name: 'sand', parent: 'fingerhut', at: [0, -RIM, 0], base: (g) => turn(g, [[0.52, 0.84], [0.3, 0.98], [0, 1.04]], 0, 0, 0, HUE.sand, { seg: 16, snow: 0 }), detail: nothing },
    { name: 'förderseil', at: [-0.2, WHEEL_Y, 0], base: (g) => g.box(0.045, 1, 0.045, 0, -1, 0, HUE.rope, { snow: 0 }), detail: nothing },
  ],
  pose: ({ up, tip, full }) => {
    const y = -0.9 + up * LIFT + RIM;
    return {
      'bügel': { y }, fingerhut: { rz: tip * 2.2 }, sand: { show: full }, 'förderseil': { sy: WHEEL_Y - y - 0.65 },
      trommel: { rz: -(up * LIFT) / DRUM_R }, rolle: { rz: -(up * LIFT) / 0.32 },
    };
  },
  lamps: [lampAt(1.02, 4.9, 1.2, 7, 0.8), lampAt(-3, 2, 0, 4, 0.3)],
});
