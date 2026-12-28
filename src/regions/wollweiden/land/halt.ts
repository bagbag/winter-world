import type { Model, Part } from '../../model.ts';
import { WARE } from '../../model.ts';
import { C, DRY, band, button, knit, lamp, needle, plate, pompom, rnd, spool, strand, stud, type V3 } from '../spinnerei/kit.ts';
import { KANTE, RAMPE, STEIG, STRUMPF } from './lage.ts';

const leer = { detail: () => {}, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const;
const W = STEIG.w / 2, D = STEIG.d / 2, REIHEN = 13, MASCHEN = 34;
/** Lauffläche: vorn die rote Reihe, die man erst übertritt, wenn der Zug steht */
const fläche = (u: number, v: number): V3 => {
  const z = D + RAMPE - v * (2 * D + RAMPE), k = Math.min(1, Math.max(0, 1 - (z - D) / RAMPE));
  return [(u * 2 - 1) * W, 0.02 + (KANTE - 0.02) * k, z];
};
const muster = (i: number, r: number): number => (r === REIHEN - 2 ? WARE.band : r === REIHEN - 1 || i === 0 || i === MASCHEN - 1 ? C.petrol : r > 2 && r < 9 && (i + (r % 2)) % 6 === 0 ? C.senf : C.creme);
/** Bahnsteig: eine Strickdecke auf großen Knöpfen, −z zeigt zum Gleis */
export const bahnsteig: Model = {
  ...leer, name: 'Bahnsteig', area: { x0: -W, x1: W, z0: -D, z1: D + RAMPE, top: KANTE },
  base: (g) => {
    g.box(2 * W - 0.1, KANTE + 0.36, 2 * D - 0.1, 0, -0.4, 0, C.balken, { snow: 0.1 });
    knit(g, MASCHEN, REIHEN, fläche, muster, 'grund', { snow: 0.15 });
    for (let i = 0; i < 7; i++) stud(g, 0.2, -W + 0.7 + i * ((2 * W - 1.4) / 6), 0.12, -D - 0.0, [C.senf, C.petrolHell, C.rosa][i % 3]!, Math.PI);
  },
  detail: (g) => {
    knit(g, MASCHEN, REIHEN, fläche, muster, 'maschen', { snow: 0.15 });
    // Fransen an den kurzen Seiten
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const z = -D + 0.15 + i * 0.24; strand(g, [[s * W, KANTE, z], [s * (W + 0.07), KANTE * 0.6, z + 0.03], [s * (W + 0.09), 0.05, z - 0.02 + rnd(i, s) * 0.05]], 0.028, i % 2 ? C.petrol : C.creme, { n: 3, seg: 3, snow: 0 }); }
  },
};

/** Dach: ein angefangenes Strickstück, noch auf der Nadel, über zwei Häkelnadeln gelegt */
const dach = (u: number, v: number): V3 => { const x = (u * 2 - 1) * 1.75; return [x, 2.62 + 0.24 * (1 - (x / 1.75) ** 2) * 0.35 + v * 0.42 - Math.sin(v * Math.PI) * 0.12, 0.85 - v * 1.6]; };
const dachmuster = (i: number, r: number): number => (r < 1 ? C.creme : (Math.floor(r / 2) + (i % 4 === 0 ? 1 : 0)) % 3 === 0 ? C.senf : Math.floor(r / 2) % 2 ? C.ziegel : C.petrol);
export const unterstand: Model = {
  ...leer, name: 'Unterstand', area: { x0: -1.8, x1: 1.8, z0: -0.9, z1: 0.9, top: 3.4 },
  // Schauseite nach −z, zum Gleis
  base: (g) => g.at(0, 0, 0, Math.PI, () => {
    for (const s of [-1, 1]) { needle(g, [s * 1.5, 0, -0.5], [s * 1.5, 3.42, -0.62], 0.07, C.holzHell, C.ziegel, DRY); g.beam([s * 1.5, 2.95, -0.6], [s * 1.5, 2.6, 0.8], 0.05, C.holzHell, DRY); }
    knit(g, 18, 9, dach, dachmuster, 'grund', { snow: 0.3 });
    knit(g, 18, 9, (u, v) => { const [x, y, z] = dach(1 - u, v); return [x, y - 0.03, z]; }, dachmuster, 'grund', DRY);
    // Bank: Brett auf zwei Garnrollen
    for (const s of [-1, 1]) spool(g, 0.3, 0.46, s * 0.95, 0, -0.2, s > 0 ? C.moos : C.pflaume, DRY);
    g.box(2.6, 0.08, 0.6, 0, 0.46, -0.2, C.holzHell, DRY);
  }),
  detail: (g) => g.at(0, 0, 0, Math.PI, () => {
    knit(g, 18, 9, dach, dachmuster, 'maschen', { snow: 0.3 });
    for (let i = 0; i < 9; i++) pompom(g, 0.09, -1.6 + i * 0.4, 2.56 + 0.08 * (1 - ((i - 4) / 4) ** 2), 0.87, [WARE.band, C.creme, C.senf][i % 3]!, 'grund');
    // Liegen gelassenes Strickzeug: Wer lange wartet, bekommt Handschuhe
    g.ball(0.17, 0.75, 0.71, -0.2, C.himmel, DRY, 9);
    for (const k of [0, 1.2, 2.3]) band(g, 0.165, 0.02, 0.75, 0.71, -0.2, C.petrolHell, { ...DRY, rx: k, rz: k * 0.7, seg: 10 });
    g.box(0.34, 0.03, 0.26, 0.2, 0.55, -0.2, C.himmel, { ...DRY, ry: 0.3 });
    for (const s of [-1, 1]) g.beam([0.02, 0.6, -0.2 + s * 0.1], [0.5, 0.62, -0.16 - s * 0.12], 0.012, C.stahl, DRY);
  }),
};

/** Haltschild am Knopfloch: Papieretikett an einer Stricknadel */
export const haltschild: Model = {
  ...leer, name: 'Haltschild', area: { x0: -0.9, x1: 0.9, z0: -0.2, z1: 0.2, top: 3.4 },
  base: (g) => {
    needle(g, [0, 0, 0], [0, 3.35, 0], 0.06, C.stahl, WARE.band, DRY);
    g.box(1.9, 0.66, 0.06, 0, 2.3, 0, C.creme, { snow: 0.4 });
  },
  detail: (g) => { for (const s of [-1, 1]) for (const k of [-1, 1]) stud(g, 0.07, k * 0.82, 2.63, s * 0.035, C.ziegel, s > 0 ? 0 : Math.PI); button(g, 0.36, 0.1, 0, 0, 0, C.petrol, { ...DRY, thread: C.creme }); },
  signs: [0, Math.PI].map((ry) => plate('Masche', 0, 2.63, ry ? -0.036 : 0.036, ry, 1.5, 0.5, { bg: '#f3e8d0', fg: '#2c5a63', border: '' })),
};

/** Leuchte: Häkelnadel, daran ein gestrickter Lampenschirm. Der Haken zeigt nach +x. */
const schirm = (u: number, v: number): V3 => { const a = u * Math.PI * 2, r = 0.44 - v * 0.26; return [0.55 + Math.cos(-a) * r, 2.12 + v * 0.42, Math.sin(-a) * r]; };
const schirmmuster = (_: number, r: number): number => (r === 0 ? C.creme : r % 2 ? C.ziegel : C.senf);
export const leuchte: Model = {
  ...leer, name: 'Nadelleuchte', area: { x0: -0.2, x1: 0.2, z0: -0.2, z1: 0.2, top: 3.1 },
  base: (g) => {
    g.cyl(0.05, 0.065, 2.706, 0, -0.006, 0, C.petrolHell, DRY, 6);
    strand(g, [[0, 2.65, 0], [0.04, 2.92, 0], [0.24, 3.06, 0], [0.48, 2.97, 0], [0.55, 2.78, 0], [0.55, 2.54, 0]], 0.05, C.petrolHell, { ...DRY, n: 8, seg: 5 });
    knit(g, 10, 4, schirm, schirmmuster, 'grund', { snow: 0.5, glow: 0.35 });
    g.ball(0.17, 0.55, 2.16, 0, C.warm, { snow: 0, glow: 1.5 }, 7);
  },
  detail: (g) => { knit(g, 10, 4, schirm, schirmmuster, 'maschen', { snow: 0.4, glow: 0.3 }); g.cyl(0.24, 0.26, 0.08, 0, 0, 0, C.ziegel, DRY, 12); },
  lamps: [lamp(0.55, 2, 0, 6.5, 0.8)],
};

/* -------------------------------------------------------- Mehlschütte */
/** Vom Beutel (Ursprung) bis über das Gleis, nach −z */
const ÜBER = -7.67;
const naht = (g: Parameters<Model['base']>[0], pts: readonly V3[], r: (t: number) => number, reihen: number, spalten: number, lage: 'grund' | 'maschen'): void => {
  // Schlauch entlang der yz-Ebene: gestrickt wie ein Ärmel
  const bei = (t: number): readonly [V3, number] => {
    const p = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(p)), f = p - i, a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(pts.length - 1, i + 2)]!;
    const q = (k: 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3), e = (k: 1 | 2) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f);
    return [[0, q(1), q(2)], Math.atan2(e(1), e(2))];
  };
  const at = (u: number, v: number): V3 => { const [p, w] = bei(v), a = u * Math.PI * 2, k = r(v); return [Math.cos(a) * k, p[1] + Math.sin(a) * k * Math.cos(w), p[2] - Math.sin(a) * k * Math.sin(w)]; };
  const ton = (_: number, n: number) => (n % 6 < 2 ? C.ziegel : C.creme);
  knit(g, spalten, reihen, at, ton, lage, { snow: 0.3 });
};
const ARM: readonly V3[] = [[0, 4.5, -0.7], [0, 4.7, -1.9], [0, 5, -3.6], [0, 5.35, -5.4], [0, 5.5, -6.7], [0, 5, ÜBER + 0.12], [0, 4.2, ÜBER], [0, 3.72, ÜBER]];
const beutel = (u: number, v: number): V3 => { const a = -u * Math.PI * 2, r = v < 0.08 ? 0.5 + v * 7 : 1.12 + Math.sin(((v - 0.08) / 0.92) * Math.PI) * 0.22 - Math.max(0, v - 0.75) * 1.9, y = 2.7 + v * 3.7; return [Math.cos(a) * r, y - 0.06 * Math.cos(a * 4) * v, Math.sin(a) * r]; };
const ähre = (i: number, r: number): number => (r > 4 && r < 13 && (i % 9 === 4 || (r > 7 && Math.abs((i % 9) - 4) === 1 + ((r + 1) % 2))) ? C.senf : r > 15 ? C.petrol : C.creme);
const strumpf: Part = { name: 'strumpf', at: [0, STRUMPF.oben, ÜBER], draw: (g) => {
  // Oben steckt er im Ärmel. Unten weitet er sich über den Stutzen des Wagens.
  for (const lage of ['grund', 'maschen'] as const) naht(g, [[0, 1.5, 0], [0, 1, 0], [0, 0.5, 0], [0, 0, 0]], (t) => 0.3 + 0.06 * t, 9, 12, lage);
  band(g, 0.37, 0.05, 0, 0.02, 0, WARE.band, { ...DRY, seg: 12 });
} };
/** Mehlbeutel über dem Bahnsteig. `senk` 0 … 1 lässt den Strumpf auf den Mehlwagen herab. */
export const mehlschütte: Model<{ readonly senk: number }> = {
  ...leer, name: 'Mehlschütte', area: { x0: -1.5, x1: 1.5, z0: -1.5, z1: 1.5, top: 7.6 },
  base: (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) needle(g, [x * 1.25, 0, z * 1.25], [x * 1.12, 7.1, z * 1.12], 0.1, x * z > 0 ? C.holzHell : C.petrolHell, C.ziegel, DRY);
    for (const y of [2.5, 6.35]) for (const s of [-1, 1]) { g.beam([-1.2, y, s * 1.2], [1.2, y, s * 1.2], 0.06, C.holz, DRY); g.beam([s * 1.2, y, -1.2], [s * 1.2, y, 1.2], 0.06, C.holz, DRY); }
    knit(g, 27, 18, beutel, ähre, 'grund', { snow: 0.3 });
    g.ball(0.78, 0, 6.35, 0, WARE.mehl, { snow: 1, sy: 0.6 }, 10);
    // Kran: eine lange Nadel hält den Ärmel
    needle(g, [0, 6.35, 1.3], [0, 6.35, ÜBER - 0.5], 0.08, C.stahl, WARE.band, DRY);
    naht(g, ARM, (t) => 0.62 - 0.2 * Math.min(1, t * 1.15), 24, 10, 'grund');
  },
  detail: (g) => {
    knit(g, 27, 18, beutel, ähre, 'maschen', { snow: 0.3 });
    naht(g, ARM, (t) => 0.62 - 0.2 * Math.min(1, t * 1.15), 24, 10, 'maschen');
    for (const z of [-3.6, -5.4]) strand(g, [[-0.5, z < -5 ? 5.3 : 5, z], [-0.3, 6, z], [0, 6.44, z], [0.3, 6, z], [0.5, z < -5 ? 5.3 : 5, z]], 0.03, WARE.band, { n: 8, seg: 4, snow: 0 });
    for (const [x, z] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]] as const) button(g, 0.34, 0.12, x, 0, z, C.senf, DRY);
    // Mehlstaub auf dem Boden
    for (let i = 0; i < 9; i++) g.ball(0.12 + rnd(i) * 0.14, (rnd(i, 2) - 0.5) * 1.8, 0.02, (rnd(i, 3) - 0.5) * 1.8, WARE.mehl, { snow: 0, sy: 0.12 }, 6);
  },
  parts: [strumpf],
  pose: ({ senk }) => ({ strumpf: { y: -STRUMPF.lang * senk } }),
  signs: [plate('Mehl für alle. Bitte nicht niesen.', 0, 2.75, 1.32, 0, 2.2, 0.36, { bg: '#f3e8d0', fg: '#2c5a63', border: '#2c5a63' })],
};
/** Wie weit der Strumpf unten ist, `t` Sekunden nach dem Halten. Geladen wird in Sekunde 2 bis 12 (sim/freight.ts), dann muss er unten sein. */
export const senkung = (t: number): number => { const s = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); }; return s((t - 0.4) / 1.6) * (1 - s((t - 12) / 1.5)); };

/** Mehlsäcke mit gestrickten Mützen */
export const säcke: Model = {
  ...leer, name: 'Mehlsäcke', area: { x0: -1.2, x1: 1.2, z0: -0.75, z1: 0.75, top: 1.5 },
  base: (g) => { for (const [x, z, k] of [[-0.68, 0.1, 1], [0.1, -0.2, 1.12], [0.76, 0.2, 0.86]] as const) { g.ball(0.44 * k, x, 0.46 * k, z, WARE.mehl, { snow: 0.3, sy: 1.12 }, 10); g.cyl(0.2 * k, 0.3 * k, 0.24 * k, x, 0.88 * k, z, WARE.mehl, DRY, 8); g.cone(0.27 * k, 0.4 * k, x, 1.02 * k, z, [C.petrol, C.ziegel, C.senf][Math.round(k * 10) % 3]!, { snow: 0.5 }, 10); } },
  detail: (g) => { for (const [x, z, k] of [[-0.68, 0.1, 1], [0.1, -0.2, 1.12], [0.76, 0.2, 0.86]] as const) { pompom(g, 0.1, x, 1.44 * k, z, C.creme, 'grund'); band(g, 0.25 * k, 0.03, x, 0.94 * k, z, WARE.band, { ...DRY, seg: 10 }); } },
};
