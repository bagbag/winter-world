import * as THREE from 'three';
import { TAU, lerp, makeRng, smooth } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Part, Pose, V3 } from '../../model.ts';
import { DRY, F, QUER, dreh, dreht, druck, haut, kreis, kugel, leiste, platte, zacken, zahnrad, type P2 } from './kit.ts';
import { KUPPEL, ROHR, type Stand } from './zustand.ts';

/*
 * Die Kuppel ist ein Auge: Der Spalt hat überall dieselbe Breite, davor liegen zwei Lider.
 * Sie gleiten auf der Kugel um eine schräge Achse zur Seite. Alles hier zeigt in Ruhe nach +z.
 */
/** Außenradius, halbe Spaltbreite, Winkel von Schwelle und Spaltende (0 Horizont vorn, π/2 Scheitel) */
export const R = 2.6;
const W = 0.66, SCHWELLE = 0.1, ENDE = 1.82;
const LID = { r: R + 0.1, breit: 0.7, von: 0.125, bis: ENDE + 0.05, auf: 0.46 };
const ACHSE = new THREE.Vector3(0, Math.sin((LID.von + LID.bis) / 2 - Math.PI / 2), Math.cos((LID.von + LID.bis) / 2 - Math.PI / 2));
const BODEN = -1.35;
/** Zähne am Kranz und am Ritzel */
const KRANZ = 72, RITZEL = 8;
/** Handrad am Zylinder: Winkel um die Kuppel und Abstand */
export const RAD = { az: 0.98, r: 3.02 } as const;

const O: V3 = [0, 0, 0];
/** Schwelle folgt unten der Rundung des Rohrs und oben den Lidern. */
const schwelle = (x: number): number => SCHWELLE + (0.1 * Math.abs(x)) / W;
/** Kugelpunkt auf Bögen gleichlaufend mit dem Spalt */
const quer = (r: number, x: number, v: number): V3 => {
  const c = Math.sqrt(Math.max(0, r * r - x * x));
  return [x, c * Math.sin(v), c * Math.cos(v)];
};
const auf = (r: number, az: number, el: number, o: Opt = {}): [number, number, number, Opt] => [...kugel(r, az, el), { ...o, ry: az, rx: -el }];

/* ---------------------------------------------------------- Sternbilder */
/** Was man in Weihnachtswelt am Himmel erkennt: Punkte und Linien, Mitte im Ursprung */
const BILD: Record<'gabel' | 'katze' | 'wurst' | 'tanne' | 'kanne', { p: readonly P2[]; l: readonly P2[] }> = {
  gabel: { p: [[-0.22, 0.5], [0, 0.52], [0.22, 0.5], [-0.2, 0.16], [0.2, 0.16], [0, 0.04], [0, -0.55]], l: [[0, 3], [2, 4], [3, 5], [4, 5], [1, 5], [5, 6]] },
  katze: { p: [[-0.42, 0.42], [-0.2, 0.2], [0.05, 0.42], [0.08, 0.05], [-0.4, 0.02], [0.35, -0.3], [-0.3, -0.42], [0.6, 0.1]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [5, 6], [6, 4], [5, 7]] },
  wurst: { p: [[-0.52, 0.12], [-0.2, -0.14], [0.2, -0.16], [0.54, 0.1], [0.3, 0.12], [-0.28, 0.14]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] },
  tanne: { p: [[0, 0.55], [-0.24, 0.16], [0.24, 0.16], [-0.38, -0.3], [0.38, -0.3], [0, -0.3], [0, -0.52]], l: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [5, 4], [5, 6]] },
  kanne: { p: [[-0.24, 0.24], [0.24, 0.24], [0.32, -0.28], [-0.3, -0.28], [0.58, 0.16], [-0.54, 0.02], [0, 0.42]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [0, 5], [5, 3], [0, 6], [6, 1]] },
};
function sternbild(g: Geo, b: { p: readonly P2[]; l: readonly P2[] }, r: number, az: number, el: number, k = 1): void {
  const an = ([x, y]: P2): [number, number] => [az + (x * k) / R / Math.cos(el + (y * k) / R), el + (y * k) / R];
  b.p.forEach((p, i) => {
    const [a, e] = an(p), [x, y, z, o] = auf(r + 0.012, a, e);
    druck(g, zacken(i % 3 ? 4 : 5, i % 3 ? 0.075 : 0.11, 0.034), x, y, z, F.gold, { ...o, glow: 3.4, rz: 0 });
  });
  for (const [i, j] of b.l) {
    const [a0, e0] = an(b.p[i]!), [a1, e1] = an(b.p[j]!);
    leiste(g, 3, (t) => { const p = kugel(r, lerp(a0, a1, lerp(0.14, 0.86, t)), lerp(e0, e1, lerp(0.14, 0.86, t))); return { p, out: p }; }, 0.016, 0.006, F.gold, { snow: 0, glow: 0.7 });
  }
}

/* ------------------------------------------------------------- Kuppel */
const kuppel = (g: Geo): void => {
  const schale = { snow: 0.5 };
  for (const [r, innen, c, o] of [[R, false, F.nacht, schale], [R - 0.1, true, F.stube, { snow: 0, glow: 0.62 }]] as const) {
    for (const s of [-1, 1]) haut(g, 9, 26, (u, v) => quer(r, s * r * Math.sin(lerp(Math.asin(W / r), Math.PI / 2, u)), v * Math.PI), O, c, { ...o, innen });
    haut(g, 4, 11, (u, v) => quer(r, lerp(-W, W, u), lerp(ENDE, Math.PI, v)), O, c, { ...o, innen });
    haut(g, 8, 1, (u, v) => quer(r, lerp(-W, W, u), v * schwelle(lerp(-W, W, u))), O, c, { ...o, innen });
  }
  // Laibung und Messingschienen des Spalts
  for (const s of [-1, 1]) {
    haut(g, 1, 18, (u, v) => quer(lerp(R - 0.1, R, u), s * W, lerp(SCHWELLE, ENDE, v)), [s * 9, 1.8, 1], F.messingDunkel, DRY);
    leiste(g, 22, (t) => { const p = quer(R - 0.01, s * (W + 0.05), t * (ENDE + 0.06)); return { p, out: p }; }, 0.08, 0.05, F.messing, { snow: 0.3 });
  }
  leiste(g, 4, (t) => { const p = quer(R - 0.01, lerp(-W, W, t), ENDE + 0.03); return { p, out: p }; }, 0.08, 0.05, F.messing, { snow: 0.3 });
  leiste(g, 8, (t) => { const x = lerp(-W, W, t), p = quer(R - 0.08, x, schwelle(x)); return { p, out: p }; }, 0.1, 0.1, F.messing, DRY);
  // Rippen laufen zum Scheitel und enden an der Schiene
  for (const a of [0.8, 1.571, 2.36]) for (const s of [-1, 1]) {
    const hoch = Math.acos(Math.min(1, (W + 0.09) / (R * Math.sin(a))));
    leiste(g, 12, (t) => { const p = kugel(R - 0.005, s * a, t * hoch); return { p, out: p }; }, 0.075, 0.03, F.messing, { snow: 0.35 });
  }
  leiste(g, 12, (t) => { const p = kugel(R - 0.005, Math.PI, t * (Math.PI - ENDE - 0.06)); return { p, out: p }; }, 0.075, 0.03, F.messing, { snow: 0.35 });
  // Zahnkranz
  dreh(g, [[R - 0.1, -0.12], [R + 0.06, -0.12], [R + 0.06, 0.09], [R - 0.1, 0.13]], 0, 0, 0, F.messingDunkel, { seg: 48, snow: 0.2 });
  for (let i = 0; i < KRANZ; i++) {
    const a = (i / KRANZ) * TAU;
    g.box(0.11, 0.14, 0.11, Math.sin(a) * (R + 0.09), -0.09, Math.cos(a) * (R + 0.09), F.messing, { ry: a, snow: 0.25 });
  }
  // Himmel auf der Haut, die Spitze trägt einen Kometen
  sternbild(g, BILD.gabel, R, 1.18, 0.55, 0.95);
  sternbild(g, BILD.katze, R, -1.18, 0.55, 0.95);
  sternbild(g, BILD.kanne, R, 1.97, 0.55);
  sternbild(g, BILD.wurst, R, -1.97, 0.6);
  sternbild(g, BILD.tanne, R, 2.77, 0.55, 0.9);
  const rng = makeRng(77);
  for (let i = 0; i < 46; i++) {
    const a = (rng() * 2 - 1) * Math.PI, e = 0.12 + rng() ** 1.4 * 1.05, r = 0.022 + rng() * 0.022;
    if (Math.abs(Math.sin(a) * Math.cos(e) * R) < W + 0.14 && Math.cos(a) > -0.2) continue;
    const [x, y, z, o] = auf(R + 0.012, a, e);
    druck(g, kreis(r, 0, 0, 6), x, y, z, F.gold, { ...o, glow: 3 });
  }
  const [kx, ky, kz] = quer(R, 0, ENDE + 0.12);
  g.cyl(0.05, 0.09, 0.2, kx, ky - 0.03, kz, F.messing, { snow: 0.2 }, 10);
  g.cyl(0.018, 0.018, 0.36, kx, ky + 0.1, kz, F.messing, DRY, 6);
  g.at(kx, ky + 0.5, kz, Math.PI / 2, () => {
    platte(g, zacken(5, 0.17, 0.07), 0.04, 0, 0, -0.02, F.gold, { snow: 0.1, glow: 1.6 });
    for (const [y, l] of [[0.05, 0.42], [-0.02, 0.56], [-0.09, 0.36]] as const) platte(g, [[-0.08, y - 0.025], [-0.08, y + 0.025], [-0.08 - l, y + 0.05]], 0.024, 0, 0, -0.012, F.messing, { snow: 0.1, glow: 0.5 });
  });
  // Innen: gemalter Himmel gegenüber dem Spalt
  for (const [a, e, r] of [[0, 0.62, 0.17], [0.13, 0.28, 0.1], [-0.15, 0.36, 0.12], [-0.07, 0.9, 0.09], [0.16, 0.8, 0.13], [0.3, 0.5, 0.09], [-0.3, 0.7, 0.1]] as const) {
    const p = kugel(R - 0.115, Math.PI + a, e);
    druck(g, zacken(5, r, r * 0.42), ...p, F.nacht, { ry: a, rx: e });
  }
  montierung(g);
};

/** Säule, Gabel und Beobachtersitz drehen mit der Kuppel. */
const montierung = (g: Geo): void => {
  const y = ROHR[1] - KUPPEL[1];
  dreh(g, [[0.78, BODEN], [0.78, BODEN + 0.1], [0.5, BODEN + 0.16], [0.4, BODEN + 0.62], [0.62, BODEN + 0.68], [0.62, BODEN + 0.78], [0, BODEN + 0.78]], 0, 0, 0, F.nacht, { seg: 20, snow: 0 });
  dreh(g, [[0.8, 0], [0.8, 0.06], [0.7, 0.06]], 0, BODEN + 0.1, 0, F.messing, { seg: 28, snow: 0 });
  for (const s of [-1, 1]) {
    platte(g, [[-0.32, BODEN + 0.7], [0.32, BODEN + 0.7], [0.2, y - 0.05], [0.12, y + 0.15], [-0.12, y + 0.15], [-0.2, y - 0.05]], 0.08, s * 0.57 - 0.04, 0, 0, F.lid, { ry: Math.PI / 2, snow: 0 });
    g.cyl(0.13, 0.13, 0.07, s * 0.63, y - 0.035, 0, F.messing, { rz: Math.PI / 2, snow: 0 }, 14);
  }
  // Tritt und Drehsitz
  for (let i = 0; i < 3; i++) g.box(0.5, 0.05, 0.2, 0.95, BODEN + 0.16 + i * 0.17, -0.55 - i * 0.2, F.brettHell, DRY);
  for (const s of [-1, 1]) g.beam([0.95 + s * 0.24, BODEN, -0.42], [0.95 + s * 0.24, BODEN + 0.62, -1.1], 0.025, F.brettDunkel, DRY);
  g.cyl(0.03, 0.03, 0.62, -0.3, BODEN, -1.5, F.messing, DRY, 8);
  g.cyl(0.22, 0.2, 0.08, -0.3, BODEN + 0.6, -1.5, F.rot, DRY, 14);
};

/* ---------------------------------------------------------------- Lider */
const lid = (s: 1 | -1) => (g: Geo): void => {
  // Außen beginnt das Lid höher: Beim Öffnen sinkt diese Ecke zum Zahnkranz.
  const v = (t: number, u = 0) => lerp(LID.von + 0.11 * u, LID.bis, t), x = (u: number) => s * u * LID.breit;
  haut(g, 5, 20, (u, t) => quer(LID.r, x(u), v(t, u)), O, F.lid, { snow: 0.45 });
  haut(g, 5, 20, (u, t) => quer(LID.r - 0.05, x(u), v(t, u)), O, F.brettDunkel, { snow: 0, innen: true });
  const rand = (at: (t: number) => V3, n: number, w: number) => leiste(g, n, (t) => { const p = at(t); return { p, out: p }; }, w, 0.07, F.messing, { snow: 0.25 });
  rand((t) => quer(LID.r - 0.045, x(0.045), v(t)), 20, 0.055);
  rand((t) => quer(LID.r - 0.045, x(0.965), v(t, 1)), 20, 0.05);
  rand((t) => quer(LID.r - 0.045, x(t), v(0.01, t)), 5, 0.05);
  rand((t) => quer(LID.r - 0.045, x(t), v(0.99)), 5, 0.05);
  // Wimpern: Nieten und Sterne
  for (let i = 1; i < 10; i++) g.ball(0.026, ...quer(LID.r + 0.012, x(0.16), v(i / 10)), F.messing, DRY, 6);
  for (const [u, t, r] of [[0.55, 0.2, 0.08], [0.42, 0.34, 0.045], [0.7, 0.4, 0.05], [0.5, 0.52, 0.1], [0.72, 0.62, 0.045], [0.45, 0.72, 0.06], [0.66, 0.82, 0.05]] as const) {
    const p = quer(LID.r + 0.012, x(u), v(t, u)), az = Math.atan2(p[0], p[2]), el = Math.asin(p[1] / Math.hypot(...p));
    druck(g, zacken(r > 0.07 ? 5 : 4, r, r * 0.4), ...p, F.gold, { ry: az, rx: -el, glow: 3 });
  }
};

/* ----------------------------------------------------------------- Rohr */
/** Liegender Drehkörper entlang +z */
const rohr = (g: Geo, p: readonly (readonly [number, number])[], color: number, o: Opt & { seg?: number } = {}) => dreh(g, p, 0, 0, 0, color, { rx: Math.PI / 2, snow: 0, seg: 24, ...o });
const RAND = 1.32;
/** Vordere Kante der Linsenfassung eingefahren, Auszug */
export const FASSUNG = { vorn: 1.9, r: 0.45, zug: 1.28 } as const;

const tubus = (g: Geo): void => {
  rohr(g, [[0.36, -0.82], [0.4, -0.76], [0.4, RAND]], F.messing);
  rohr(g, [[0.4, RAND], [0.35, RAND], [0.35, 0.6]], F.messingDunkel);
  for (const z of [-0.76, -0.2, 0.36, RAND - 0.12]) rohr(g, [[0.4, z], [0.43, z], [0.43, z + 0.09], [0.4, z + 0.09]], F.nacht);
  rohr(g, [[0, -1.32], [0.1, -1.32], [0.1, -1.2], [0.07, -1.18], [0.07, -1.1], [0.15, -1.08], [0.15, -0.94], [0.22, -0.92], [0.3, -0.82], [0.36, -0.82]], F.messingDunkel);
  rohr(g, [[0, -1.36], [0.085, -1.36], [0.125, -1.3], [0.125, -1.24]], F.eisen, { seg: 14 });
  // Höhenrad auf der einen, Gegengewicht auf der anderen Seite
  platte(g, zahnrad(32, 0.62, 0.06), 0.05, 0.44, 0, 0, F.messing, { ry: Math.PI / 2, snow: 0, loch: [0, 1, 2, 3, 4].map((i) => kreis(0.13, Math.cos(i * 1.257) * 0.33, Math.sin(i * 1.257) * 0.33, 12)) });
  g.beam([-0.38, -0.12, -0.5], [-0.5, -0.12, -1.0], 0.03, F.eisen, DRY);
  g.ball(0.11, -0.5, -0.12, -1.02, F.nacht, DRY, 12);
  // Sucher
  dreh(g, [[0.05, -0.5], [0.05, 0.5], [0.075, 0.55], [0.075, 0.8], [0.055, 0.8], [0.055, 0.74], [0, 0.74]], 0, 0.54, 0, F.messing, { rx: Math.PI / 2, seg: 12, snow: 0 });
  for (const z of [-0.2, 0.4]) g.box(0.05, 0.12, 0.05, 0, 0.38, z, F.nacht, DRY);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.ball(0.018, Math.sin(a) * 0.435, Math.cos(a) * 0.435, RAND - 0.075, F.gold, DRY, 5); }
};
/** Auszug mit der Linse: eine Iris, die zurückschaut */
const auszug = (g: Geo): void => {
  const v = FASSUNG.vorn, r = FASSUNG.r;
  rohr(g, [[0.33, -0.1], [0.33, v - 0.44]], 0xf0c878);
  rohr(g, [[0.33, v - 0.44], [r - 0.05, v - 0.4], [r, v - 0.34], [r, v - 0.04], [r - 0.03, v], [r - 0.06, v], [r - 0.06, v - 0.09]], F.messing, { seg: 32 });
  rohr(g, [[r, v - 0.24], [r + 0.012, v - 0.23], [r + 0.012, v - 0.17], [r, v - 0.16]], F.nacht, { seg: 32 });
  const z = v - 0.09;
  druck(g, kreis(r - 0.06, 0, 0, 32), 0, 0, z, 0x1d3f86, { glow: -0.5 });
  druck(g, kreis(r - 0.09, 0, 0, 32), 0, 0, z + 0.006, F.linse, { glow: -1.05, loch: [kreis(0.17, 0, 0, 24)] });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; druck(g, [[-0.012, 0.18], [0.012, 0.18], [0.004, 0.3], [-0.004, 0.3]], 0, 0, z + 0.012, 0x2f7fd0, { rz: a, glow: -0.8 }); }
  druck(g, kreis(0.17, 0, 0, 24), 0, 0, z + 0.006, 0x0a1430);
  druck(g, kreis(0.075, 0.1, 0.13, 14), 0, 0, z + 0.018, 0xffffff, { glow: -2.2 });
  druck(g, kreis(0.032, -0.1, -0.12, 10), 0, 0, z + 0.018, 0xffffff, { glow: -1.2 });
};
const blitz = (g: Geo): void => {
  druck(g, zacken(4, 1.5, 0.1), 0, 0, 0, 0xfff2c8, { glow: -5 });
  druck(g, zacken(4, 0.85, 0.12), 0, 0, 0.01, 0xfff2c8, { glow: -5, rz: Math.PI / 4 });
  druck(g, kreis(0.3, 0, 0, 20), 0, 0, 0.02, 0xffffff, { glow: -7 });
};
/** Ritzel am Zahnkranz, Welle und Handrad auf Kinderhöhe */
const ritzel = (g: Geo): void => {
  platte(g, zahnrad(RITZEL, 0.29, 0.1), 0.16, 0, 0.08, 0, F.messing, { rx: Math.PI / 2, snow: 0 });
  g.cyl(0.04, 0.04, 1.62, 0, -1.7, 0, F.eisen, DRY, 8);
  g.torus(0.27, 0.035, 0, -1.62, 0, F.rot, { rx: Math.PI / 2, snow: 0 });
  for (let i = 0; i < 3; i++) g.box(0.5, 0.03, 0.04, 0, -1.635, 0, F.messing, { ry: (i * Math.PI) / 3, snow: 0 });
  g.cyl(0.035, 0.03, 0.15, 0.27, -1.6, 0, F.brettHell, DRY, 8);
};

export const kuppelTeile: readonly Part[] = [
  { name: 'kuppel', at: KUPPEL, draw: kuppel },
  { name: 'lidLinks', at: KUPPEL, draw: lid(-1) },
  { name: 'lidRechts', at: KUPPEL, draw: lid(1) },
  { name: 'rohr', at: ROHR, draw: tubus },
  { name: 'auszug', at: ROHR, draw: auszug },
  { name: 'blitz', at: ROHR, draw: blitz },
  { name: 'ritzel', at: [Math.sin(RAD.az) * RAD.r, KUPPEL[1], Math.cos(RAD.az) * RAD.r], draw: ritzel },
];

/** Reihenfolge: Erst weichen die Lider, dann hebt sich das Rohr und fährt aus. Zurück ebenso. */
export function kuppelPose(s: Stand): Record<string, Pose> {
  const auf = smooth(0, 0.6, s.spalt), aus = smooth(0.55, 1, s.spalt), el = lerp(0.16, s.el, smooth(0.35, 0.8, s.spalt));
  return {
    kuppel: { ry: s.az },
    lidLinks: dreht(s.az, ACHSE, auf * LID.auf),
    lidRechts: dreht(s.az, ACHSE, -auf * LID.auf),
    rohr: dreht(s.az, QUER, -el),
    auszug: dreht(s.az, QUER, -el, aus * FASSUNG.zug),
    blitz: { ...dreht(s.az, QUER, -el, FASSUNG.vorn + FASSUNG.zug + 0.05), sx: 0.3 + 0.7 * s.blitz, sy: 0.3 + 0.7 * s.blitz, show: s.blitz > 0.02 && aus > 0.9 },
    ritzel: { ry: -s.az * (KRANZ / RITZEL) },
  };
}
/** Platz am Okular in den Maßen des Bauwerks, für Lupe */
export const amOkular = (az: number): { at: V3; heading: number } => ({ at: [Math.sin(az) * -1.55, KUPPEL[1] + BODEN, Math.cos(az) * -1.55], heading: az });
