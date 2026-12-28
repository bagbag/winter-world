import type { Geo } from '../../view/geo.ts';
import { HUE, digits, dot, hoop, lampAt, line, match, moving, nothing, part, seat, sheet, slat, turn, whole, type Seat, type Shape, type V3, area } from './kit.ts';
import { barrel, coil, lifebuoy, sack } from './clutter.ts';

/* Boote: Bug nach +z, Wasserlinie bei y = 0. Beide passen unter die Zollstockbrücke (lichte Höhe 4,7). */

/* ---------------------------------------------------------- Nussschale */
export const SHELL = 0xa9713f;
/** Walnusshälfte: u rundum (0 = rechts, ¼ = Bug), v vom Kiel zum Rand */
export const nut = (u: number, v: number, inner = 0): V3 => {
  const a = u * Math.PI * 2, b = v * Math.PI * 0.5, c = Math.cos(a), s = Math.sin(a);
  const tip = 1 + 0.1 * Math.max(0, s) ** 6 + 0.05 * Math.max(0, -s) ** 6;
  const wrinkle = inner ? 0 : 0.05 * Math.sin(b * 1.9) * (Math.sin(a * 11 + Math.sin(b * 7) * 1.4) + 0.6 * Math.sin(a * 17 - b * 9));
  const r = Math.sin(b) ** 0.72 * (1 - inner) + wrinkle;
  return [c * 1.75 * r, -0.62 + (1 - Math.cos(b)) * (1.42 + 0.22 * s * s) * (1 - inner * 0.2) + inner * 0.6, s * 2.65 * tip * r];
};
const nutshellBase = (g: Geo): void => {
  sheet(g, 'nuss', 56, 9, (u, v) => nut(1 - u, v), SHELL, { snow: 0, tint: (u, v) => 0.82 + 0.2 * Math.sin((1 - u) * Math.PI * 22 + Math.sin(v * 11) * 1.4) });
  sheet(g, 'nussinnen', 32, 6, (u, v) => nut(u, v, 0.09), 0xd3a36a, { snow: 0 });
  sheet(g, 'nussrand', 56, 1, (u, v) => { const o = nut(u, 1), i = nut(u, 1, 0.09); return v ? [i[0], o[1] + 0.05, i[2]] : [o[0], o[1] + 0.03, o[2]]; }, 0xe0b981, { snow: 0, flip: true });
  sheet(g, 'nusskante', 32, 1, (u, v) => { const o = nut(u, 1), i = nut(u, 1, 0.09); return [i[0], v ? i[1] - 0.02 : o[1] + 0.05, i[2]]; }, 0xd3a36a, { snow: 0, flip: true });
  // Boden, Bänke, Mast, Segel aus Briefpapier
  turn(g, [[1, 0.16], [0, 0.16]], 0, 0, 0, HUE.woodDark, { sx: 1.24, sz: 2, seg: 24, snow: 0 });
  g.box(2.75, 0.09, 0.5, 0, 0.5, -0.75, HUE.wood, { snow: 0 });
  g.box(2.5, 0.09, 0.42, 0, 0.5, 1.05, HUE.wood, { snow: 0 });
  match(g, [0, 0.12, 0.62], [0, 3.75, 0.62], 0.075);
  g.beam([0, 1.3, 0.66], [0, 1.22, -1.75], 0.05, HUE.wood, { snow: 0 });
  sheet(g, 'segel', 8, 8, (u, v) => {
    const l = 2.25 * (1 - v) + 0.04;
    return [0.34 * Math.sin(Math.min(1, u * 1.1) * Math.PI) * Math.sin((0.12 + v * 0.8) * Math.PI), 1.36 + v * 2.2 - u * 0.06 * (1 - v), 0.54 - u * l];
  }, HUE.flour, { both: true, snow: 0 });
  // Laterne am Bug
  g.beam([0, 1.02, 2.62], [0, 1.6, 2.78], 0.04, HUE.iron, { snow: 0 });
  g.ball(0.15, 0, 1.68, 2.8, 0xffc985, { glow: 4, snow: 0 }, 8);
};
const nutshellDetail = (g: Geo): void => {
  for (const [z, w] of [[-0.75, 2.75], [1.05, 2.5]] as const) for (const k of [-0.09, 0.09]) g.box(w - 0.1, 0.02, 0.02, 0, 0.585, z + k, HUE.woodDark, { snow: 0 });
  for (const s of [-1, 1]) g.box(0.12, 0.36, 0.3, s * 0.8, 0.15, -0.75, HUE.woodDark, { snow: 0 });
  // Liniertes Papier, rote Randlinie: das Segel war ein Schreibheft
  for (const f of [1, -1] as const) for (let i = 1; i < 9; i++) {
    const v = i / 10.5, p = (u: number): V3 => {
      const l = 2.25 * (1 - v) + 0.04;
      return [0.34 * Math.sin(Math.min(1, u * 1.1) * Math.PI) * Math.sin((0.12 + v * 0.8) * Math.PI) + f * 0.014, 1.36 + v * 2.2 - u * 0.06 * (1 - v), 0.54 - u * l];
    };
    line(g, [p(0.02), p(0.2), p(0.45), p(0.7), p(0.97)], 0.009, HUE.paper, { snow: 0 });
  }
  for (let i = 0; i < 5; i++) hoop(g, 0.1, 0.02, 0, 1.45 + i * 0.45, 0.6, HUE.band, { seg: 8, snow: 0 });
  line(g, [[0, 3.6, 0.62], [0, 2.4, 1.75], [0, 1.0, 2.66]], 0.018, HUE.rope, { snow: 0 });
  sheet(g, 'stander', 4, 1, (u, v) => [Math.sin(u * 5) * 0.05, 3.66 - v * 0.26 * (1 - u) - u * 0.12, 0.54 - u * 0.7], HUE.band, { both: true, snow: 0 });
  turn(g, [[0.2, 1.8], [0.15, 1.95], [0, 1.98]], 0, 0, 2.8, HUE.brass, { seg: 10, snow: 0 });
  // Sitzkissen, Suppentopf für Quast, Leine, Rettungsknopf
  g.box(0.62, 0.08, 0.42, -0.55, 0.59, -0.75, HUE.band, { snow: 0 });
  g.box(0.62, 0.08, 0.42, 0.55, 0.59, -0.75, HUE.glass, { snow: 0 });
  g.at(0.62, 0.165, 0.1, 0, () => {
    turn(g, [[0.22, 0], [0.25, 0.05], [0.25, 0.3], [0.27, 0.32], [0.1, 0.4], [0, 0.4]], 0, 0, 0, HUE.paper, { seg: 14, snow: 0 });
    g.ball(0.04, 0, 0.43, 0, HUE.brass, { snow: 0 }, 6);
    for (const s of [-1, 1]) g.torus(0.06, 0.018, s * 0.28, 0.22, 0, HUE.paper, { snow: 0 });
  });
  g.at(-0.5, 0.165, 0.1, 0.4, () => { coil.base(g); coil.detail(g); }, 0.7);
  g.at(0, 0.75, -2.3, 0, () => { lifebuoy.base(g); lifebuoy.detail(g); }, 0.8);
  // Schlepphaken
  g.cyl(0.07, 0.09, 0.34, 0.45, 0.74, -2.12, HUE.iron, { snow: 0 }, 8);
  hoop(g, 0.09, 0.03, 0.45, 0.94, -2.12, HUE.rope, { seg: 10, snow: 0 });
  for (const s of [-1, 1] as const) g.at(s * 1.05, 0.62, 1.95, s * 0.75, () => digits(g, 1, 0, 0.02, 0.2, 0.36, HUE.flour));
};
/** Zustand eines Boots: Ruderausschlag, höchstens 0,5, dem Kurs entgegen; Ladung 0 bis 1 */
export type BoatState = { readonly rudder: number; readonly load: number };
const tiller = (z: number, y: number, len: number): Shape & { readonly name: string; readonly at: V3 } => ({
  name: 'ruder', at: [0, y, z],
  base: (g) => {
    g.beam([0, 0.12, 0.05], [0, 0.24, len], 0.045, HUE.wood, { snow: 0 });
    g.cyl(0.055, 0.055, 1.15, 0, -1, 0, HUE.woodDark, { snow: 0 }, 8);
    slat(g, 0.95, 0.4, 0.07, 0, -1.05, -0.17, HUE.wood, { rz: Math.PI / 2, ry: Math.PI / 2, snow: 0 });
  },
  detail: (g) => { g.ball(0.075, 0, 0.24, len, HUE.band, { snow: 0 }, 8); },
});
/** Swantjes Nussschale: 5,8 lang, 3,5 breit, 3,9 über Wasser. Platz für vier. */
export const nutshell = moving<BoatState>({
  name: 'Nussschale', area: area(-1.8, 1.8, -3.2, 3, 3.9), base: nutshellBase, detail: nutshellDetail, parts: [tiller(-2.86, 0.95, 0.95)],
  pose: (s) => ({ ruder: { ry: s.rudder } }),
  lamps: [lampAt(0, 1.68, 2.8, 4.5, 0.6)],
});

/** Kiste am Ruder für den Film, 0,35 hoch: Von dort sieht man Swantje über den Bordrand. */
export const nutshellCrate = part({
  name: 'kiste', at: [-0.62, 0.16, -1.45],
  base: (g) => g.box(0.62, 0.35, 0.56, 0, 0, 0, HUE.wood, { snow: 0 }),
  detail: (g) => { for (const y of [0.04, 0.24]) g.box(0.66, 0.07, 0.6, 0, y, 0, HUE.woodDark, { snow: 0 }); },
});
/** Der Rumpf als Teil, wenn sie fährt */
export const nutshellHull = part({ name: 'rumpf', at: [0, 0, 0], base: nutshellBase, detail: nutshellDetail });

/* ------------------------------------------------------------ Mehlkahn */
/** Mehlschaufel als Lastkahn: hinten rund und hoch, vorn flach ausgezogen. t: 0 Heck … 1 Bug */
const W = 1.95, L = 9.4;
const rib = (t: number) => {
  const z = -L / 2 + t * L, stern = Math.sin(Math.min(1, t / 0.13) * Math.PI * 0.5), bow = Math.min(1, (1 - t) / 0.3);
  return { z, w: W * (0.42 + 0.58 * stern) * (0.7 + 0.3 * Math.sin(bow * Math.PI * 0.5)), floor: -0.62 + 1.05 * (1 - bow) ** 1.7 + 0.35 * (1 - stern), rim: 0.72 + 0.3 * (1 - bow) ** 1.5 + 0.35 * (1 - stern) };
};
/** Boden des Laderaums */
const HOLD = 0.1;
/** Spant: v von der einen Kante unten herum zur anderen */
const hull = (t: number, v: number, inset = 0): V3 => {
  const r = rib(Math.min(1 - inset * 0.05, Math.max(inset * 0.1, t))), a = (v - 0.5) * 2, k = Math.abs(a), w = r.w - inset, round = 0.62;
  const x = k < round ? (a / round) * w * 0.86 : Math.sign(a) * w * (0.86 + 0.14 * Math.sin(((k - round) / (1 - round)) * Math.PI * 0.5));
  const y = k < round ? r.floor + inset : r.floor + inset + (r.rim - r.floor - inset) * ((k - round) / (1 - round)) ** 1.25;
  // Der Laderaum bleibt über der Wasserlinie, sonst stünde das Meer darin.
  return [x, inset ? Math.max(y, HOLD) : y, r.z];
};
const bargeBase = (g: Geo): void => {
  sheet(g, 'kahn', 26, 16, (u, v) => hull(u, v), HUE.wood, { flip: true, snow: 0, tint: (_u, v) => (Math.round(v * 16) % 2 ? 0.9 : 1) });
  sheet(g, 'kahninnen', 26, 16, (u, v) => hull(u, v, 0.11), 0xc98f48, { snow: 0 });
  for (const e of [0, 1]) sheet(g, 'kahnrand' + e, 26, 1, (u, v) => { const o = hull(u, e), i = hull(u, e, 0.11); return v ? [i[0], o[1] + 0.05, i[2]] : [o[0], o[1] + 0.05, o[2]]; }, HUE.woodDark, { snow: 0.4, both: true });
  for (const e of [0, 1]) sheet(g, 'kahnkante' + e, 26, 1, (u, v) => { const o = hull(u, e); return [o[0] * 1.012, o[1] + (v ? 0.05 : -0.16), o[2]]; }, HUE.woodDark, { snow: 0, both: true });
  // Spiegel hinten, Lippe vorn
  for (const t of [0, 1]) sheet(g, 'kahnende' + t, 16, 1, (u, v) => { const p = hull(t, u), top = rib(t).rim + 0.05; return [p[0], v ? Math.max(p[1], top) : p[1], p[2]]; }, HUE.wood, { both: true, snow: 0 });
  // Schaufelstiel mit Loch: Lager für das Ruder
  g.beam([0, 1.02, -4.45], [0, 1.24, -5.55], 0.2, HUE.woodDark, { snow: 0.3 });
  g.ball(0.25, 0, 1.25, -5.6, HUE.woodDark, { snow: 0.3 }, 12);
  // Achterdeck, Bank, Laterne
  g.box(3.1, 0.12, 1.5, 0, 0.5, -3.3, HUE.wood, { snow: 0.3 });
  g.box(1.5, 0.4, 0.4, 0, 0.62, -3.75, HUE.paper, { snow: 0.3 });
  match(g, [1.35, 0.5, -2.75], [1.35, 2.3, -2.75], 0.065);
  g.ball(0.16, 1.35, 1.86, -2.52, 0xffc985, { glow: 4, snow: 0 }, 8);
  for (const z of [-2.5, 2.35]) g.box(3.45, 0.16, 0.16, 0, 0.62, z, HUE.woodDark, { snow: 0.4 });
};
const bargeDetail = (g: Geo): void => {
  // Bordwandplanken und Kopfnägel
  for (const s of [-1, 1]) for (let i = 2; i < 18; i++) {
    const t = i / 19, r = rib(t);
    g.ball(0.045, s * r.w * 1.015, r.rim - 0.06, r.z, HUE.brass, { snow: 0 }, 5);
  }
  for (const t of [0.3, 0.45, 0.6, 0.75]) for (const s of [-1, 1]) line(g, [hull(t, s > 0 ? 0.98 : 0.02, 0.14), hull(t, s > 0 ? 0.86 : 0.14, 0.14), hull(t, s > 0 ? 0.78 : 0.22, 0.14)].map((p) => [p[0], p[1] + 0.02, p[2]] as const), 0.05, HUE.woodDark, { snow: 0 });
  for (let x = -1.4; x <= 1.4; x += 0.35) g.box(0.02, 0.02, 1.48, x, 0.61, -3.3, HUE.woodDark, { snow: 0 });
  // Fender aus Knöpfen, an rotem Garn
  for (const s of [-1, 1]) for (const [i, z] of [-2, 0, 2].entries()) {
    line(g, [[s * 1.92, 0.76, z], [s * 2.02, 0.5, z]], 0.02, HUE.band, { snow: 0 });
    turn(g, [[0, -0.05], [0.24, -0.06], [0.27, 0], [0.24, 0.06], [0.16, 0.03], [0, 0.03]], s * 2.03, 0.3, z, [HUE.band, HUE.glass, HUE.paper][i]!, { rz: -s * Math.PI / 2, seg: 14, snow: 0 });
    for (const [dy, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) dot(g, 0.03, s * 2.07, 0.3 + dy * 0.06, z + dz * 0.06, HUE.ink, { ry: s * Math.PI / 2 });
  }
  g.beam([1.35, 2.1, -2.75], [1.35, 2.1, -2.5], 0.022, HUE.iron, { snow: 0 });
  g.beam([1.35, 2.1, -2.52], [1.35, 1.98, -2.52], 0.018, HUE.iron, { snow: 0 });
  turn(g, [[0.2, 1.96], [0.13, 2.08], [0, 2.1]], 1.35, 0, -2.52, HUE.brass, { seg: 10, snow: 0 });
  // Sitzplatz des Schiffers: Decke, Kanne, Leine
  g.box(0.7, 0.05, 0.44, -0.3, 1.02, -3.75, HUE.band, { snow: 0 });
  for (const x of [-0.5, -0.3, -0.1]) g.box(0.05, 0.065, 0.46, x, 1.015, -3.75, HUE.flour, { snow: 0 });
  turn(g, [[0.15, 0.62], [0.18, 0.72], [0.11, 0.9], [0, 0.94]], -1.1, 0, -3.1, HUE.glass, { seg: 12, snow: 0 });
  g.torus(0.09, 0.02, -1.29, 0.78, -3.1, HUE.glass, { snow: 0 });
  g.at(0.75, 0.62, -3.05, 0.5, () => { coil.base(g); coil.detail(g); }, 0.65);
  // Schleppöse und Zahl am Bug
  g.torus(0.13, 0.04, 0, 1.0, 4.72, HUE.iron, { ry: Math.PI / 2, snow: 0 });
  for (const s of [-1, 1] as const) g.at(s * 1.72, 0.5, 2.9, s * (Math.PI / 2 - 0.14), () => digits(g, 2, 0, 0.1, 0.1, 0.42, HUE.band));
  seat(g, (q) => { barrel.base(q); barrel.detail(q); }, [[-0.9, HOLD, 2.8, 0, 0.75]]);
};
/** Plätze der Mehlsäcke, von unten nach oben; ein Vorrat von 0 bis 1 füllt sie der Reihe nach. */
export const bargeLoad: readonly Seat[] = [
  ...[-1.9, -1.05, -0.2, 0.65, 1.5].flatMap((z) => [-1, 0, 1].map((x) => [x * 1.04, HOLD, z + x * 0.03, 0.04 * x + z * 0.03, 1] as const)),
  ...[-1.5, -0.65, 0.2, 1.05].flatMap((z) => [-0.62, 0.5].map((x) => [x, HOLD + 0.4, z, 0.08 - z * 0.06, 1] as const)),
  ...[-1.05, -0.2, 0.62].map((z) => [z * 0.12, HOLD + 0.8, z, 1.5 + z * 0.1, 1] as const),
];
/** Ein Säckchen für alle Plätze, dann teilen sie sich die Form. */
const flour = whole(sack());
const stapel = Array.from({ length: Math.ceil(bargeLoad.length / 3) }, (_, i) => bargeLoad.slice(i * 3, i * 3 + 3));
/** Mehlkahn: 10,6 lang mit Stiel, 4,1 breit. Die Ladung besteht aus einzelnen Säcken. */
export const flourBarge = moving<BoatState>({
  name: 'Mehlkahn', area: area(-2.1, 2.1, -6, 4.9, 2.4),
  base: bargeBase, detail: bargeDetail,
  parts: [
    tiller(-5.62, 1.32, 1.5),
    // Drei Säcke je Teil: einer nach dem anderen wäre zu viel Bewegtes.
    ...stapel.map((s, i) => ({ name: `stapel${i}`, at: [0, 0, 0] as const, draw: (g: Geo) => { for (const [x, y, z, ry] of s) g.at(x, y, z, ry ?? 0, () => flour(g)); } })),
  ],
  pose: (s) => ({ ruder: { ry: s.rudder }, ...Object.fromEntries(stapel.map((_, i) => [`stapel${i}`, { show: i < Math.round(s.load * stapel.length) }])) }),
  lamps: [lampAt(1.35, 1.86, -2.52, 4.5, 0.55)],
});
/** Der Rumpf als Teil, wenn er fährt */
export const bargeHull = part({ name: 'rumpf', at: [0, 0, 0], base: bargeBase, detail: bargeDetail });
/** Schleppleine an der Nussschale, 1 lang nach −z: zeigt auf die Schleppöse des Kahns, sz ist die Entfernung */
export const towRope = part({ name: 'schleppleine', at: [0.45, 0.94, -2.12], base: (g) => { for (let i = 0; i < 6; i++) { const y = (k: number) => -0.5 * 4 * (k / 6) * (1 - k / 6) * 0.5; g.beam([0, y(i), -i / 6], [0, y(i + 1), -(i + 1) / 6], 0.03, HUE.rope, { snow: 0 }); } }, detail: nothing });
