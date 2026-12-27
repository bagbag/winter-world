import type { Geo } from '../../../view/geo.ts';
import { clamp } from '../../../core/math.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import { C, DRY, circle, dust, lantern, sackDown, sackUp, sag, sheet, tube, turn } from './kit.ts';
import { level, type MuehlenState } from './zustand.ts';

/**
 * Mehlsteg: Oben, auf Höhe der Weide (y = 6), warten die Säcke im Schuppen; über die Sackrutsche gleiten sie in den Kahn.
 * y = 0 ist der Wasserspiegel, +z zeigt aufs Meer hinaus. Der Kahn liegt auf der Seite −x, Bug nach +z.
 */
export const LAND = 6, DECK = 1.35, X0 = -1.75, X1 = 2.45, Z1 = 15.4;
/** Liegeplatz des Mehlkahns (10,6 lang, 4,1 breit): Mitte und Kurs */
export const BERTH = { x: -4.15, z: 7.6, ry: 0 } as const;
const TOP: V3 = [-1.9, LAND + 1.25, -1.2], END: V3 = [-3.75, 1.75, 6.1];
/** Weg eines Sacks vom Schuppen in den Kahn; die letzten zehn Prozent sind der Plumps */
export function loadPath(t: number): { x: number; y: number; z: number; ry: number; rz: number } {
  const q = clamp(t / 0.9), f = clamp((t - 0.9) / 0.1), ease = q * q * (1.6 - 0.6 * q);
  const p = [0, 1, 2].map((k) => TOP[k]! + (END[k]! - TOP[k]!) * ease);
  return { x: p[0]! - f * 0.2, y: p[1]! + 0.1 - 0.42 * Math.sin(ease * Math.PI) - f * f * 0.85, z: p[2]! + f * 0.55, ry: Math.atan2(END[0] - TOP[0], END[2] - TOP[2]) + Math.PI / 2, rz: (1 - f) * Math.atan((TOP[1] - END[1] + 0.42 * Math.PI * Math.cos(ease * Math.PI)) / Math.hypot(END[0] - TOP[0], END[2] - TOP[2])) };
}
const trough = (u: number, v: number): V3 => {
  const k = (v - 0.5) * 2, dx = END[0] - TOP[0], dz = END[2] - TOP[2], l = Math.hypot(dx, dz);
  return [TOP[0] + dx * u + (dz / l) * k * 0.5, TOP[1] + (END[1] - TOP[1]) * u - 0.42 * Math.sin(u * Math.PI) + Math.abs(k) ** 3 * 0.36, TOP[2] + dz * u - (dx / l) * k * 0.5];
};
/** Häkelnadel als Pfahl: Schaft im Wasser, oben der Haken */
const hook = (g: Geo, x: number, z: number, top: number, color: number, side: number): void => {
  g.cyl(0.17, 0.17, top + 1.3, x, -1.4, z, color, { snow: 0 }, 9);
  tube(g, [[x, top - 0.2, z], [x, top + 0.3, z], [x + side * 0.1, top + 0.56, z], [x + side * 0.34, top + 0.6, z], [x + side * 0.46, top + 0.4, z]], 0.13, color, { sides: 7, snow: 0.6 });
};
const PILES: readonly (readonly [x: number, z: number, top: number, color: number, side: number])[] = [
  [X1 - 0.1, 7.4, 3.3, C.petrolHell, -1], [X0 + 0.15, 10.9, 3.3, C.rosa, 1], [X1 - 0.1, 14.9, 3.3, C.senf, -1], [X0 + 0.15, 14.9, 4.1, C.garnrot, 1],
];

export const mehlsteg: Model<MuehlenState> = {
  name: 'Mehlsteg',
  area: { x0: -6.3, x1: 4, z0: -6.4, z1: Z1 + 0.4, top: LAND + 4.4 },
  base: (g) => {
    // Kaimauer aus drei gestapelten Garnkarten
    const wall = [C.creme, C.petrolHell, C.creme, C.garnrot] as const;
    wall.forEach((c, i) => g.box(8.4 - (i % 2) * 0.3, 1.9, 1.5 - (i % 2) * 0.16, -0.4, -1.66 + i * 1.9, -0.75, c, { snow: 0.5 }));
    g.box(8.6, 0.18, 6.2, -0.4, LAND - 0.18, -3.2, C.holzHell, { snow: 0.6 });
    // Steg
    g.box(X1 - X0, 0.14, Z1, (X0 + X1) / 2, DECK - 0.24, Z1 / 2, C.holzDunkel, { snow: 0.2 });
    for (let i = 0; i < 22; i++) g.box(X1 - X0 + 0.24, 0.12, 0.64, (X0 + X1) / 2 + Math.sin(i * 2.7) * 0.06, DECK - 0.1, 0.36 + i * 0.703, i % 5 === 3 ? 0xc79a63 : C.holzHell, { snow: 0.75 });
    for (const [x, z, t, c, s] of PILES) hook(g, x, z, t, c, s);
    for (const [x, z] of [[X0 + 0.2, 2.6], [X1 - 0.2, 2.6], [X0 + 0.15, 6.9]] as const) g.cyl(0.17, 0.17, DECK + 1.3, x, -1.4, z, C.stahl, DRY, 8);
    // Laternen an den Haken; die letzte trägt eine eigene Flamme
    PILES.forEach(([x, z, t, , s], i) => { if (i !== 3) lantern(g, x + s * 0.46, t - 0.33, z, false); });
    // Treppe vom Land auf den Steg
    for (let i = 0; i < 14; i++) g.box(1.25, 0.12, 0.46, 1.62, DECK + 0.2 + i * 0.33, 5.45 - i * 0.4, C.holz, { snow: 0.8 });
    for (const s of [-1, 1]) g.beam([1.62 + s * 0.68, DECK, 5.7], [1.62 + s * 0.68, LAND - 0.08, 0.05], 0.11, C.holzDunkel, { snow: 0.4 });
    // Schuppen: vier Garnrollenstapel, Dach aus einem gefalteten Wollmusterbogen
    for (const x of [-3.9, 1.2]) for (const z of [-5.3, -2.2]) turn(g, [[0.3, 0], [0.3, 0.14], [0.17, 0.22], [0.17, 1.2], [0.28, 1.28], [0.28, 1.4], [0.17, 1.48], [0.17, 2.36], [0.3, 2.44], [0.3, 2.56], [0, 2.56]], x, LAND, z, C.holz, { seg: 10, snow: 0 });
    g.box(5.5, 0.16, 0.2, -1.35, LAND + 2.5, -2.2, C.holzDunkel, DRY);
    g.box(5.5, 0.16, 0.2, -1.35, LAND + 2.5, -5.3, C.holzDunkel, DRY);
    g.roof(6.3, 1.45, 4.6, -1.35, LAND + 2.62, -3.75, WARE.papier, { snow: 1 });
    g.box(5.2, 2.4, 0.1, -1.35, LAND, -5.32, C.creme, DRY);
    // Sackrutsche
    sheet(g, 16, 6, trough, 0xd9893b, { snow: 0, back: 0xa8622a });
    g.box(1.5, 1.18, 1.1, TOP[0], LAND, TOP[2] - 0.6, C.holzDunkel, { snow: 0.3 });
    for (const u of [0.3, 0.62]) for (const v of [0.02, 0.98]) { const p = trough(u, v); g.cyl(0.07, 0.07, p[1] + 1.3, p[0], -1.4, p[2], C.stahl, DRY, 6); }
    // Bank am Ende: Platz für zwei
    g.box(1.9, 0.1, 0.5, 0.5, DECK + 0.42, 12.9, C.holz, { snow: 0.6 });
    g.box(1.9, 0.42, 0.08, 0.5, DECK + 0.72, 12.66, C.holz, { rx: -0.12, snow: 0.5 });
    // Schilder
    g.box(2.9, 0.66, 0.1, -1.35, LAND + 2.4, -1.42, C.holzDunkel, { snow: 0.6 });
  },
  detail: (g) => {
    // Bretterenden, Nägel, Mauernähte
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) g.ball(0.035, (X0 + X1) / 2 + s * 1.85, DECK + 0.025, 0.36 + i * 0.703, C.eisen, { sy: 0.4, snow: 0 }, 5);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 26; i++) g.box(0.06, 1.72, 0.05, -4.35 + i * 0.31, -1.5 + k * 1.9, (k % 2 ? -0.08 : 0) + 0.002, [0xd9c9a6, 0x3d7378, 0xd9c9a6, 0x96291f][k]!, DRY);
    for (const [x, z, t, c, s] of PILES) {
      for (const y of [t - 0.75, t - 0.6]) turn(g, [[0.175, -0.04], [0.2, 0], [0.175, 0.04]], x, y, z, c === C.garnrot ? C.creme : C.garnrot, { seg: 10, snow: 0 });
      if (t < 4) lantern(g, x + s * 0.46, t - 0.33, z, true);
    }
    // Belegknöpfe und Leinen des Kahns
    for (const z of [3.4, 9.4]) { turn(g, [[0.2, 0], [0.13, 0.1], [0.12, 0.3], [0.26, 0.38], [0.24, 0.48], [0, 0.5]], X0 + 0.3, DECK, z, C.garnrot, { seg: 12, soft: true, snow: 0.6 }); tube(g, circle(12, 0.17).map(([x, q]) => [X0 + 0.3 + x, DECK + 0.2, z + q] as const), 0.035, C.seil, { closed: true, sides: 4, snow: 0 }); }
    turn(g, [[0.4, 0], [0.42, 0.1], [0.3, 0.17], [0.16, 0.14], [0.14, 0]], X0 + 0.75, DECK + 0.02, 10.0, C.seil, { seg: 14, soft: true, snow: 0.4, tint: (i) => 0.8 + (i % 2) * 0.2 });
    // Knöpfe als Fender
    for (const [z, c] of [[4.4, C.senf], [8.2, C.petrol], [12.1, C.garnrot]] as const) { turn(g, [[0, 0], [0.33, 0.02], [0.36, 0.08], [0.3, 0.14], [0.2, 0.09], [0, 0.09]], X0 - 0.12, DECK - 0.5, z, c, { rz: Math.PI / 2, seg: 14, snow: 0 }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) g.ball(0.035, X0 - 0.21, DECK - 0.5 + a * 0.08, z + b * 0.08, C.tinte, { sx: 0.4, snow: 0 }, 5); g.beam([X0 - 0.1, DECK - 0.2, z], [X0 - 0.05, DECK, z], 0.025, C.garnrot, DRY); }
    // Handlauf der Treppe und Leine am Steg
    const rail: V3[] = [[2.3, DECK + 0.95, 5.7], [2.3, LAND + 0.85, 0.1]];
    for (let i = 0; i <= 4; i++) { const t = i / 4, y = DECK + (LAND - DECK) * t, z = 5.7 - 5.6 * t; g.cyl(0.03, 0.03, 0.95, 2.3, y, z, C.stahl, DRY, 5); g.ball(0.09, 2.3, y + 0.97, z, i % 2 ? C.senf : C.garnrot, { snow: 0.4 }, 7); }
    tube(g, rail.map(([x, y, z]) => [x, y - 0.06, z] as const), 0.03, C.garnrot, { sides: 4, snow: 0.2 });
    for (const [a, b] of [[7.4, 14.9]] as const) tube(g, sag([X1 - 0.1, 2.35, a], [X1 - 0.1, 2.35, b], 0.35, 14), 0.04, C.seil, { sides: 5, ply: 0.25, snow: 0.4 });
    // Geländer an der Kante oben
    for (const x of [-4.4, -3.5, -2.9]) { g.cyl(0.035, 0.035, 0.9, x, LAND, -0.2, C.stahl, DRY, 5); g.ball(0.1, x, LAND + 0.95, -0.2, C.petrol, { snow: 0.4 }, 7); }
    tube(g, [[-4.4, LAND + 0.7, -0.2], [-3.5, LAND + 0.66, -0.2], [-2.9, LAND + 0.7, -0.2]], 0.03, C.garnrot, { sides: 4, snow: 0 });
    // Ränder der Rutsche
    for (const v of [0, 1]) tube(g, Array.from({ length: 17 }, (_, i) => trough(i / 16, v)), 0.055, C.holzDunkel, { sides: 5, snow: 0.4 });
    // Schuppen: Wäscheklammern halten das Papierdach, Garn um die Säulen, Karren, Liste
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) if (s < 0 || i < 2 || i > 4) g.at(-4.1 + i * 1.1, LAND + 2.62, -3.75 + s * 2.2, s > 0 ? 0 : Math.PI, () => {
      for (const [y, a] of [[0.13, 0.63], [-0.12, 0.45]] as const) g.box(0.17, 0.09, 0.62, 0, y, 0.12, i % 2 ? C.holzHell : C.rosa, { rx: a, snow: 0.3 });
      g.torus(0.07, 0.022, 0, 0.09, 0.14, C.stahl, { ry: Math.PI / 2, snow: 0 });
    });
    for (const [x, z, c] of [[-3.9, -5.3, C.garnrot], [1.2, -5.3, C.senf], [-3.9, -2.2, C.petrol], [1.2, -2.2, C.heide]] as const) for (const [y0, y1] of [[0.24, 1.18], [1.5, 2.34]] as const) for (let y = y0 + 0.06; y < y1; y += 0.115) turn(g, [[0.19, -0.065], [0.235, 0], [0.19, 0.065]], x, LAND + y, z, c, { seg: 10, soft: true, snow: 0 });
    g.box(0.7, 0.9, 0.05, 0.2, LAND + 1, -5.24, C.holzDunkel, DRY);
    g.box(0.58, 0.76, 0.03, 0.2, LAND + 1.07, -5.21, 0xfbf5e6, DRY);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3 + (i % 3); k++) g.box(0.02, 0.08, 0.01, 0 + k * 0.06, LAND + 1.72 - i * 0.11, -5.19, C.tinte, { rz: k === 4 ? 1.1 : 0, snow: 0 });
    // Mehlspur vom Schuppen zur Rutsche, auf dem Steg und auf der Bank
    dust(g, 0.7, TOP[0] + 0.9, LAND + 0.015, TOP[2] - 0.4, { seed: 3, floor: C.holzHell });
    dust(g, 0.5, -0.6, LAND + 0.012, -2.6, { seed: 6, floor: C.holzHell });
    dust(g, 0.5, X0 + 0.7, DECK + 0.03, 6.1, { seed: 2, floor: C.holzHell });
    // Bankbeine, Decke, Thermoskanne und zwei Becher
    for (const x of [-0.25, 1.25]) for (const z of [12.75, 13.08]) g.box(0.09, 0.44, 0.09, x, DECK, z, C.holzDunkel, DRY);
    for (let i = 0; i < 6; i++) g.box(0.115, 0.03, 0.52, 0.72 + i * 0.115, DECK + 0.52, 12.92, i % 2 ? C.creme : C.garnrot, DRY);
    turn(g, [[0.1, 0], [0.1, 0.36], [0.07, 0.42], [0.07, 0.5], [0, 0.5]], -0.75, DECK + 0.02, 12.9, C.petrol, { seg: 10, snow: 0.3 });
    for (const z of [12.65, 13.12]) turn(g, [[0.06, 0], [0.08, 0.13], [0.05, 0.13], [0, 0.05]], -0.95, DECK + 0.02, z, C.creme, { seg: 8, snow: 0 });
    // Warnschild an eigenem Stiel
    g.cyl(0.04, 0.04, 1.5, -1.05, DECK, 1.2, C.holz, DRY, 6);
    g.box(1.36, 0.66, 0.06, -1.05, DECK + 1.2, 1.2, C.holzDunkel, { snow: 0.6 });
  },
  parts: [
    { name: 'steg-sack', at: [0, 0, 0], draw: (g) => sackDown(g, 0, 0, 0, 0, true, DRY) },
    { name: 'steg-laterne', at: [X0 + 0.61, 3.77, 14.9], draw: (g) => { g.beam([0, 0.6, 0], [0, 0.22, 0], 0.02, C.eisen, DRY); lantern(g, 0, -0.4, 0, false, true); lantern(g, 0, -0.4, 0, true); } },
    ...[1, 2, 3, 4].map((n) => ({ name: `steg-vorrat${n}`, at: [0, LAND, 0] as const, draw: (g: Geo) => stack(g, n) })),
  ],
  pose: (s) => {
    const n = level(s.pier, 4), p = loadPath(s.load);
    return {
      'steg-sack': { ...p, show: s.load >= 0 && s.load <= 1 },
      // Hängt still; bei Wind pendelt sie. Wer wartet, stellt sie auf die Bank.
      'steg-laterne': s.waiting ? { x: 1.75, y: DECK + 0.92 - 3.77, z: -2.0 } : { rz: Math.sin(s.turn[2] * 2.4) * 0.05 + s.wind * 0.08 },
      ...Object.fromEntries([1, 2, 3, 4].map((k) => [`steg-vorrat${k}`, { show: k === n }])),
    };
  },
  lamps: [
    ...PILES.map(([x, z, t, , s]) => ({ x: x + s * 0.46, y: t - 0.1, z, r: 4.6, color: C.warm, power: 0.55 })),
    { x: -1.3, y: LAND + 2.2, z: -2.6, r: 5.5, color: C.warm, power: 0.6 },
  ],
  windows: [],
  signs: [
    { text: 'Mehlsteg', w: 2.7, h: 0.52, o: { bg: '#f1e4c8', fg: '#3b2f2a', font: '"Old Standard TT", serif' }, at: [-1.35, LAND + 2.73, -1.365], ry: 0 },
    { text: 'Bitte nicht\npusten', w: 1.26, h: 0.56, o: { bg: '#3f78b8', fg: '#fff7e2' }, at: [-1.05, DECK + 1.53, 1.235], ry: 0 },
  ],
  smokes: [],
};
/** Sackstapel im Schuppen, vier Stufen */
function stack(g: Geo, n: number): void {
  const all: [number, number, number, number][] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let h = 0; h < 2 - (r === 3 ? 1 : 0); h++) all.push([-3.2 + c * 1.06 + h * 0.12, h * 0.42, -4.8 + r * 0.66, Math.sin(r * 3 + c * 5 + h) * 0.09]);
  for (const [x, y, z, a] of all.sort((a, b) => a[2] - b[2]).slice(0, n * 7)) sackDown(g, x, y, z, a, true, DRY);
  sackUp(g, 0.5, 0, -2.75, 0.5, 1, true, DRY);
}
