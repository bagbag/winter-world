import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import { C, DRY, INNEN, circle, cog, disc, dust, lantern, pinwheel, sackDown, sackUp, sheet, shell, stone, tube, turn, windowAt, type P2 } from './kit.ts';
import { level, type MuehlenState } from './zustand.ts';

/** Ritsch, die Pfeffermühle: schmal, gedrechselt, immer in Eile. Mahlt grob und zieht jeden Sack hoch, ob er will oder nicht. */
const OPEN = 0.95, WALL = 0.24, AXIS = 11.3, FRONT = 2.15;
const LOW: readonly P2[] = [[2.72, 0.3], [2.72, 0.66], [2.5, 0.78], [2.46, 2.2], [2.36, 3.6], [2.16, 4.7]];
const HIGH: readonly P2[] = [[2.16, 4.7], [2.3, 4.82], [2.32, 5], [2.12, 5.16], [1.86, 5.9], [1.42, 6.9], [1.16, 7.9], [1.12, 8.5], [1.3, 9.15], [1.62, 9.6]];
const HEAD: readonly P2[] = [[1.62, 9.82], [1.72, 10.2], [1.74, 10.9], [1.6, 11.7], [1.2, 12.4], [0.62, 12.8], [0.36, 12.92]];
/** Halbmesser des Holzes auf einer Höhe */
const rAt = (y: number): number => {
  const p = [...LOW, ...HIGH, ...HEAD];
  for (let i = 1; i < p.length; i++) if (y <= p[i]![1]) { const a = p[i - 1]!, b = p[i]!, d = b[1] - a[1]; return d ? a[0] + ((b[0] - a[0]) * (y - a[1])) / d : b[0]; }
  return p.at(-1)![0];
};
const HOIST = { x: 2.95, z: 0.55, top: 8.35, low: 1.5, high: 6.6 };
/** Der Aufzug hängt an der Flügelwelle: rauf, runter, rauf. */
const lift = (turn: number): number => {
  const t = (turn / 26) % 2, u = t < 1 ? t : 2 - t;
  return HOIST.low + (HOIST.high - HOIST.low) * u * u * (3 - 2 * u);
};
const at = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];

export const ritsch: Model<MuehlenState> = {
  name: 'Ritsch',
  area: { x0: -3.9, x1: 4.1, z0: -3.6, z1: 4.6, top: 14.7 },
  base: (g) => {
    // Korkuntersetzer als Fundament
    turn(g, [[3.55, -0.5], [3.6, 0.22], [3.5, 0.3], [0, 0.3]], 0, 0, 0, 0xc4935f, { seg: 28, snow: 0.8 });
    shell(g, LOW, WALL, OPEN, { out: C.nuss, in: C.creme, cut: C.holzHell }, { seg: 26, soft: false, snow: 0.3 });
    disc(g, 2.3, 0, 0.34, 0, C.holz, { seg: 24, ...INNEN });
    disc(g, 2.1, 0, 4.66, 0, C.holzDunkel, { seg: 24, down: true, ...INNEN });
    turn(g, HIGH, 0, 0, 0, C.nuss, { seg: 26, soft: true, snow: 0.7 });
    // Metallring, drehbarer Kopf, Rändelmutter
    turn(g, [[1.5, 9.56], [1.7, 9.6], [1.7, 9.82], [1.5, 9.86]], 0, 0, 0, C.stahl, { seg: 26, snow: 0.4 });
    turn(g, HEAD, 0, 0, 0, C.nuss, { seg: 24, soft: true });
    turn(g, [[0.3, 12.86], [0.3, 13.1], [0.44, 13.16], [0.44, 13.42], [0.26, 13.56], [0, 13.6]], 0, 0, 0, C.messing, { seg: 12, snow: 0.6 });
    for (const y of [5.24, 6.55]) turn(g, [[rAt(y) + 0.02, y], [rAt(y) + 0.07, y + 0.09], [rAt(y + 0.18) + 0.02, y + 0.18]], 0, 0, 0, C.creme, { seg: 26, snow: 0.3 });
    // Flügelachse
    g.cyl(0.16, 0.16, 1.2, 0, AXIS - 0.6, 1.5, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
    // Mahlwerk
    turn(g, [[1, 0.34], [1, 0.86], [0, 0.86]], 0, 0, -0.35, C.holzDunkel, { seg: 12, ...INNEN });
    g.at(0, 0, -0.35, 0, () => stone(g, 1.12, 0.32, 0.86, false));
    // Aufzugsbalken mit Rolle
    g.beam([0.6, HOIST.top + 0.12, HOIST.z * 0.4], [HOIST.x + 0.35, HOIST.top + 0.12, HOIST.z], 0.13, C.holzDunkel, { snow: 0.8 });
    g.beam([1.2, 6.75, HOIST.z * 0.5], [2.35, HOIST.top, HOIST.z * 0.85], 0.09, C.holzDunkel, { snow: 0.3 });
    for (const [x, z, r] of [[-1.55, 0.55, 0.5], [-1.5, -0.4, -0.4], [1.62, -0.55, 1.1]] as const) sackUp(g, x, 0.34, z, r, 0.95, false, INNEN);
    lantern(g, -1.95, 4.0, 1.72, false);
    // Schild über der Öffnung
    g.box(2.3, 0.72, 0.12, 0, 4.72, 2.28, C.holzDunkel, { snow: 0.6 });
  },
  detail: (g) => {
    // Drechselrillen und Kork
    for (const y of [2.2, 2.32, 3.6]) turn(g, [[rAt(y) + 0.005, y - 0.025], [rAt(y) + 0.025, y], [rAt(y) + 0.005, y + 0.025]], 0, 0, 0, C.holzDunkel, { seg: 26, from: OPEN + 0.01, to: Math.PI * 2 - OPEN - 0.01, snow: 0 });
    for (const y of [8.05, 8.2, 8.35, 10.25, 10.4, 11.9]) turn(g, [[rAt(y) + 0.005, y - 0.025], [rAt(y) + 0.03, y], [rAt(y) + 0.005, y + 0.025]], 0, 0, 0, C.holzDunkel, { seg: 24, snow: 0 });
    for (let i = 0; i < 46; i++) { const a = i * 2.4, y = -0.05 + ((i * 7) % 5) * 0.05; g.ball(0.05 + (i % 3) * 0.02, Math.sin(a) * 3.57, y, Math.cos(a) * 3.57, 0x98683c, { sy: 0.6, snow: 0 }, 5); }
    for (const [x, z, a] of circle(12, 0.45)) g.box(0.05, 0.27, 0.03, x, 13.16, z, C.holzDunkel, { ry: a, snow: 0 });
    // Fensterrahmen mit Laden
    for (const s of [-1, 1]) g.at(...at(s * 0.62, 1.93, 5.62), s * 0.62, () => {
      g.box(0.98, 0.1, 0.34, 0, -0.1, -0.06, C.creme, { snow: 0.8 });
      g.box(0.98, 0.12, 0.3, 0, 0.92, -0.08, C.creme, { snow: 0.8 });
      for (const q of [-1, 1]) { g.box(0.1, 0.92, 0.26, q * 0.44, 0, -0.06, C.creme, DRY); g.box(0.3, 0.9, 0.05, q * 0.66, 0, 0.04, C.rot, { ry: -q * 0.35, snow: 0 }); }
    });
    // Dielen, Mahlfurchen, Stirnrad unter der Decke
    for (let x = -1.9; x <= 1.9; x += 0.42) { const l = Math.sqrt(2.22 ** 2 - x * x); g.box(0.025, 0.012, 2 * l, x, 0.34, 0, C.holzDunkel, INNEN); }
    g.at(0, 0, -0.35, 0, () => stone(g, 1.12, 0.32, 0.86, true));
    for (const [x, z] of circle(3, 1.02, 0.5)) g.beam([x, 0.34, z - 0.35], [x * 0.84, 3.02, z * 0.84 - 0.35], 0.05, C.holz, INNEN);
    // Einfülltrichter auf drei Beinen, Rüttelschuh
    turn(g, [[0.32, 2.3], [0.8, 3], [0.86, 3], [0.86, 3.08], [0.78, 3.08], [0.3, 2.36]], 0, 0, -0.35, C.holz, { seg: 8, ...INNEN });
    disc(g, 0.72, 0, 2.93, -0.35, 0xd6b169, { inner: 0.12, seg: 10, ...INNEN });
    // Rutsche in den Sack, Mehl läuft
    g.beam([0.7, 1.0, 0.35], [1.02, 0.86, 0.95], 0.13, C.holzHell, INNEN);
    sackUp(g, 1.1, 0.34, 1.12, 0.3, 0.6, true, INNEN);
    for (const [x, z, r] of [[-1.55, 0.55, 0.5], [-1.5, -0.4, -0.4], [1.62, -0.55, 1.1]] as const) g.at(x, 0.34, z, r, () => { g.torus(0.13, 0.03, 0, 0.74, 0, C.rot, { rx: Math.PI / 2, ...INNEN }); g.box(0.24, 0.16, 0.02, 0, 0.32, 0.345, WARE.papier, INNEN); });
    dust(g, 0.55, 1.05, 0.355, 1.05, { ...INNEN, seed: 2, floor: C.holz });
    dust(g, 0.7, -0.2, 0.352, 1.1, { ...INNEN, seed: 5, floor: C.holz });
    dust(g, 0.5, 0.6, 0.35, 2.9, { seed: 3 });
    // Schaufel, Besen, Siebe an der Wand
    g.beam([-0.62, 0.36, 1.35], [-1.02, 1.5, 0.72], 0.03, C.holz, INNEN);
    g.box(0.3, 0.32, 0.04, -0.58, 0.36, 1.4, C.stahl, { ry: -0.5, rx: -0.4, ...INNEN });
    for (const [a, y, r] of [[2.4, 2.4, 0.34], [2.05, 3.1, 0.25], [-2.4, 2.7, 0.3]] as const) { const [x, , z] = at(a, 2.06, y); turn(g, [[r, -0.05], [r, 0.05], [r - 0.05, 0.05], [r - 0.05, -0.05]], x, y, z, C.holzHell, { rx: Math.PI / 2, ry: a, seg: 14, ...INNEN }); disc(g, r - 0.05, x, y, z, C.stahl, { rx: Math.PI / 2, ry: a + Math.PI, seg: 12, ...INNEN }); }
    lantern(g, -1.95, 4.0, 1.72, true);
    // Korkstufe und Fußmatte
    turn(g, [[0.7, 0], [0.7, 0.16], [0, 0.16]], 0, 0, 3.75, 0xb58453, { seg: 14, snow: 0.7 });
    // Sprossenleiter hinten links bis zum Kopf
    const foot = at(-2.2, 2.9, 0.3), head = at(-2.2, 1.85, 9.5), side = [Math.cos(-2.2) * 0.26, -Math.sin(-2.2) * 0.26] as const;
    for (const s of [-1, 1]) g.beam([foot[0] + s * side[0], foot[1], foot[2] + s * side[1]], [head[0] + s * side[0], head[1], head[2] + s * side[1]], 0.045, C.holzHell, DRY);
    for (let i = 1; i < 20; i++) { const t = i / 20, p = foot.map((v, k) => v + (head[k]! - v) * t); g.beam([p[0]! - side[0], p[1]!, p[2]! - side[1]], [p[0]! + side[0], p[1]!, p[2]! + side[1]], 0.03, C.holzHell, DRY); }
    // Seilrolle
    turn(g, [[0.16, -0.05], [0.12, 0], [0.16, 0.05]], HOIST.x, HOIST.top, HOIST.z, C.messing, { rz: Math.PI / 2, seg: 10, snow: 0 });
    g.beam([HOIST.x, HOIST.top + 0.1, HOIST.z], [1.2, 9.1, 0.3], 0.02, C.seil, DRY);
    // Zwei Ersatzsäcke draußen
    sackDown(g, 3.0, 0.3, 1.5, 1.2, true);
  },
  parts: [
    { name: 'ritsch-rad', at: [0, AXIS, FRONT], draw: (g) => pinwheel(g, { r: 3.35, blades: 4, front: (i) => (i % 2 ? C.creme : 0xd8432f), back: 0xe9604a, knopf: C.creme, kopf: C.petrol }) },
    { name: 'ritsch-welle', at: [0, 1.2, -0.35], draw: (g) => {
      turn(g, [[1.08, 0], [1.08, 0.3], [1.02, 0.36], [0.3, 0.36], [0.16, 0.22], [0, 0.22]], 0, 0, 0, C.stein, { seg: 18, ...INNEN });
      for (const [x, z, a] of circle(3, 0.68)) g.box(0.2, 0.03, 0.34, x, 0.35, z, C.eisen, { ry: a, ...INNEN });
      g.cyl(0.09, 0.09, 3.2, 0, 0.22, 0, C.eisen, INNEN, 6);
      cog(g, 0.62, 14, 0.16, 0, 2.9, 0, C.holz);
    } },
    { name: 'ritsch-seil', at: [HOIST.x, HOIST.top - 0.12, HOIST.z], draw: (g) => { g.cyl(0.022, 0.022, 1, 0, -1, 0, C.seil, DRY, 5); } },
    { name: 'ritsch-last', at: [HOIST.x, 0, HOIST.z], draw: (g) => { g.torus(0.09, 0.025, 0, -0.06, 0, C.eisen, DRY); sackUp(g, 0, -1.05, 0, 0.4, 1, true, DRY); } },
    ...[1, 2, 3].map((n) => ({ name: `ritsch-vorrat${n}`, at: [0, 0.3, 0] as const, draw: (g: Geo) => { for (const [x, y, z, r] of ([[-3.0, 0, 1.2, 0.3], [-2.95, 0.42, 1.05, -0.2], [-3.05, 0.84, 1.15, 0.5]] as const).slice(0, n)) sackDown(g, x, y, z, 1.5 + r, true); } })),
    { name: 'ritsch-schal', at: [0, 7.3, 0], draw: (g) => scarf(g) },
  ],
  pose: (s) => {
    const y = lift(s.turn[0]), n = level(s.stock, 3);
    return {
      'ritsch-rad': { rz: -s.turn[0] },
      'ritsch-welle': { ry: s.turn[0] * 1.7 },
      'ritsch-seil': { sy: HOIST.top - 0.12 - y },
      'ritsch-last': { y, ry: Math.sin(s.turn[0] * 0.21) * 0.5 },
      ...Object.fromEntries([1, 2, 3].map((k) => [`ritsch-vorrat${k}`, { show: k === n }])),
      'ritsch-schal': { show: s.scarf, rz: Math.sin(s.turn[0] * 0.4) * 0.012 },
    };
  },
  lamps: [{ x: 0, y: 3, z: 2.4, r: 6.5, color: C.warm, power: 0.75 }],
  windows: [-1, 1].map((s) => { const [x, y, z] = at(s * 0.62, 1.98, 6.02); return windowAt(x, y, z, s * 0.62, 0.8, 0.82, s < 0 ? KIND.pflanze : KIND.regal); }),
  signs: [{ text: 'Ritsch', w: 2.1, h: 0.54, o: { bg: '#f1e4c8', fg: '#3b2f2a', font: '"Old Standard TT", serif' }, at: [0, 5.08, 2.36], ry: 0 }],
  smokes: [],
};

/** Mutter Masches Schal, dreimal um die Taille geweht (G2). Mitte bei 7,3. */
function scarf(g: Geo): void {
  const rows = 3, len = rows * Math.PI * 2 + 0.9, face = (u: number, v: number): V3 => {
    const a = 0.5 + u * len, y = -0.9 + u * 1.5 + (v - 0.5) * 0.62, r = rAt(7.3 + y) + 0.1 + u * 0.12 + Math.sin(v * Math.PI) * 0.05;
    return at(a, r, y);
  };
  sheet(g, 66, 3, face, WARE.band, { snow: 0.3, paint: (i) => (i % 22 > 19 ? C.creme : WARE.band), back: WARE.band });
  for (const [a, l, s] of [[0.5, 2.3, 1], [0.85, 1.7, -1]] as const) {
    const [x, , z] = at(a, 1.72, 0);
    sheet(g, 3, 8, (u, v) => [x + (u - 0.5) * 0.6 + v * v * s * 0.35, -0.75 - (1 - (1 - v)) * l + (u - 0.5) * 0.1, z + 0.1 + Math.sin(v * 4 + s) * 0.16 + v * 0.55], WARE.band, { snow: 0, paint: (_i, j) => (j === 6 ? C.creme : WARE.band), back: WARE.band });
    for (let i = 0; i < 5; i++) tube(g, [[x - 0.26 + i * 0.13 + s * 0.35, -0.75 - l, z + 0.1 + Math.sin(4 + s) * 0.16 + 0.55], [x - 0.26 + i * 0.14 + s * 0.38, -1.05 - l, z + 0.7]], 0.03, WARE.band, { sides: 3, snow: 0 });
  }
}
