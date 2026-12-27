import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { SCHRIFT, bogenBase, bogenDetail, himmel, kroneBase, kroneDetail, mond, sonne } from './himmel.ts';
import { C, DRY, HOLZ, STAHL, STOFF, becher, farbtopf, haeuschen, kiste, kreis, mal, pinsel, platte, rohr } from './kit.ts';
import { AUSSEN, BODEN, INNEN, K, KRONE, TISCH } from './masse.ts';

/** Woraus sich der Klub ergibt. `katze` sind Sekunden seit ihrem Auftritt, unter 0 ist sie nicht da. */
export type Stand = { readonly stunde: number; readonly licht: boolean; readonly katze: number };

const X = INNEN.x, Z = INNEN.z, B = BODEN;
/** Werkbank an der Rückwand, darüber das Bord; Oberkanten über den Dielen */
const BANK = { x0: -1.05, x1: X - 0.04, z: -Z + 0.27, d: 0.5, y: 0.64 } as const, BORD = 1.16;
export const UHR = { x: -X + 0.36, y: B + 1.32, z: -Z + 0.05, r: 0.23 } as const;
export const LAMPEN = [-0.95, 0.95].map((x) => ({ x, y: TISCH.y + 0.78, z: -0.62 }));
const LUPE = { x: 1.62, z: BANK.z + 0.04 } as const;
/** Steht in der Miniatur dort, wo draußen der Klub steht */
const KLUB: V3 = [9.6 * K, TISCH.y + 0.05, TISCH.z + 20.6 * K];

function tisch(g: Geo): void {
  const { y, z, w, d } = TISCH;
  // Rahmen wie am großen Tisch: Zarge, Eckbeine, Streben, Ablage mit Kisten
  for (const s of [-1, 1]) g.box(w + 0.2, 0.17, 0.05, 0, y - 0.185, z + s * (d / 2 + 0.035), 0xa8713c, HOLZ).box(0.05, 0.17, d + 0.12, s * (w / 2 + 0.035), y - 0.185, z, 0xa8713c, HOLZ);
  g.box(w + 0.02, 0.06, d + 0.02, 0, y - 0.13, z, 0x8b5a34, HOLZ);
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.1, y - B - 0.1, 0.1, s * (w / 2 - 0.08), B, z + q * (d / 2 - 0.08), C.holzDunkel, HOLZ);
}
function waende(g: Geo): void {
  g.box(X * 2 + 0.02, BODEN - 2.3, Z * 2 + 0.02, 0, 2.3, 0, C.diele, { snow: 0, stuff: 'bretter' });
  for (const [w, x, z, ry] of [[X * 2, 0, -Z, 0], [X * 2, 0, Z, Math.PI], [Z * 2, -X, 0, TAU / 4], [Z * 2, X, 0, -TAU / 4]] as const) g.at(x, B, z, ry, () => {
    g.box(w, KRONE - B - 0.13, 0.02, 0, 0, 0.005, C.putz, { snow: 0, stuff: 'putz' });
    g.box(w, 0.56, 0.02, 0, 0.09, 0.02, C.täfelung, { snow: 0, stuff: 'latten' });
    g.box(w, 0.09, 0.035, 0, 0, 0.022, C.leiste, HOLZ).box(w, 0.045, 0.05, 0, 0.64, 0.025, C.leiste, HOLZ);
    g.box(w, 0.07, 0.05, 0, KRONE - B - 0.2, 0.02, C.holzDunkel, HOLZ);
  });
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.11, KRONE - B - 0.13, 0.11, s * (X - 0.04), B, q * (Z - 0.04), C.holzDunkel, HOLZ);
}
/** Fenster von innen: Rahmen, tiefe Bank, kühles Glas. Sie sitzen dort, wo außen welche sind. */
function fenster(g: Geo, x: number, z: number, ry: number): void {
  g.at(x, B, z, ry, () => {
    g.box(0.66, 0.74, 0.012, 0, 0.74, 0.018, 0x7f9db4, STAHL);
    for (const s of [-1, 1]) g.box(0.055, 0.84, 0.05, s * 0.34, 0.7, 0.03, C.creme, HOLZ).box(0.73, 0.055, 0.05, 0, s > 0 ? 1.47 : 0.7, 0.03, C.creme, HOLZ);
    g.box(0.03, 0.74, 0.03, 0, 0.74, 0.03, C.creme, HOLZ).box(0.66, 0.03, 0.03, 0, 1.12, 0.03, C.creme, HOLZ).box(0.84, 0.035, 0.16, 0, 0.67, 0.07, C.creme, HOLZ);
    for (const s of [-1, 1]) mal(3, (i) => g.box(0.055, 0.66, 0.018 + (i % 2) * 0.014, s * (0.4 + i * 0.045), 0.84, 0.045, C.rot, STOFF));
    g.beam([-0.6, 1.53, 0.06], [0.6, 1.53, 0.06], 0.012, C.messing, STAHL);
  });
}

function werkbank(g: Geo): void {
  const { x0, x1, z, d, y } = BANK, w = x1 - x0, m = (x0 + x1) / 2, top = B + y, r = makeRng(511);
  g.box(w, 0.055, d, m, top - 0.055, z, C.holzHell, HOLZ).box(w, 0.09, 0.03, m, top - 0.145, z + d / 2 - 0.04, C.holz, HOLZ);
  for (const x of [x0 + 0.06, m + 0.1, x1 - 0.06]) for (const s of [-1, 1]) g.box(0.07, y - 0.05, 0.07, x, B, z + s * (d / 2 - 0.06), C.holz, HOLZ);
  // Schubladen rechts, Kisten und Papierrollen links darunter
  mal(3, (i) => {
    g.box(0.86, 0.15, 0.4, x1 - 0.52, B + 0.02 + i * 0.165, z, [C.täfelung, C.senf, C.rot][i]!, HOLZ);
    for (const s of [-1, 1]) g.ball(0.016, x1 - 0.52 + s * 0.2, B + 0.095 + i * 0.165, z + 0.21, C.messing, STAHL, 8);
  });
  g.at(x0 + 0.42, B + 0.01, z + 0.02, 0.06, () => { kiste(g, 0.5, 0.26, 0.34, 0x9a6b3f); mal(7, (i) => g.cyl(0.028, 0.028, 0.42, -0.17 + (i % 4) * 0.11, 0.06, -0.07 + (i >> 2) * 0.13, [C.papier, C.blaupause, 0xe9d6a8][i % 3]!, { snow: 0, rz: (r() - 0.5) * 0.3 }, 12)); });
  g.at(x0 + 1.05, B + 0.01, z + 0.03, -0.1, () => { kiste(g, 0.42, 0.2, 0.32, 0xb98a58); mal(9, (i) => g.box(0.05 + r() * 0.08, 0.05, 0.05 + r() * 0.05, (r() - 0.5) * 0.24, 0.1 + r() * 0.08, (r() - 0.5) * 0.16, [C.holzHell, C.holz, C.diele][i % 3]!, { ...HOLZ, ry: r() * 3, rz: r() * 0.6 })); });

  g.at(0, top, z, 0, () => {
    // Farbtöpfe, zwei stehen offen, daneben das Pinselglas
    [C.rot, C.senf, C.grün, C.blau, C.creme, C.rosa, 0x7a4a8a].forEach((c, i) => farbtopf(g, x0 + 0.12 + (i % 4) * 0.12, (i > 3 ? 1 : 0) * 0, -0.13 + (i > 3 ? 0.13 : 0) + (i % 2) * 0.012, c, i === 5));
    g.cyl(0.05, 0.043, 0.11, x0 + 0.66, 0, -0.13, 0x9fc4c8, STAHL, 14);
    mal(6, (i) => pinsel(g, [x0 + 0.66 + Math.cos(i) * 0.02, 0.02, -0.13 + Math.sin(i) * 0.02], [x0 + 0.66 + Math.cos(i * 1.05) * 0.07, 0.25 + (i % 3) * 0.025, -0.13 + Math.sin(i * 1.05) * 0.06], [C.rot, C.blau, C.creme][i % 3]!));
    // Leimtopf auf seinem Fleck
    g.cyl(0.075, 0.08, 0.003, x0 + 0.86, 0, 0.02, 0xe8d9a8, DRY, 16).cyl(0.055, 0.06, 0.1, x0 + 0.86, 0.002, -0.0, C.email, { ...DRY, stuff: 'metall' }, 16).cyl(0.048, 0.048, 0.004, x0 + 0.86, 0.1, 0, 0xf0dfae, DRY, 14);
    pinsel(g, [x0 + 0.96, 0.17, 0.03], [x0 + 0.87, 0.06, 0], 0xf0dfae);
    // Schneidematte mit Bastelbogen: ein Haus, noch flach, daneben Schere und Messer
    g.at(0.42, 0, 0.03, -0.06, () => {
      g.box(0.66, 0.008, 0.4, 0, 0, 0, 0x2f6b5a, DRY);
      mal(9, (i) => g.box(0.003, 0.001, 0.38, -0.3 + i * 0.075, 0.008, 0, 0x5f9a86, DRY)); mal(5, (i) => g.box(0.63, 0.001, 0.003, 0, 0.008, -0.16 + i * 0.08, 0x5f9a86, DRY));
      g.box(0.44, 0.004, 0.31, -0.05, 0.009, 0, C.papier, { snow: 0, ry: 0.1 });
      g.at(-0.05, 0.0135, 0, 0.1, () => {
        for (const [x, w2, c] of [[-0.15, 0.09, 0xe0b04a], [-0.055, 0.09, 0xd98a5a], [0.04, 0.09, 0xe0b04a], [0.135, 0.09, 0xd98a5a]] as const) {
          g.box(w2, 0.0012, 0.1, x, 0, 0.02, c, DRY);
          for (const s of [-1, 1]) g.box(0.018, 0.0008, 0.026, x + s * 0.02, 0.0013, 0.02, 0x35404a, DRY);
        }
        g.box(0.185, 0.0012, 0.075, -0.1, 0, -0.07, C.rot, DRY).box(0.185, 0.0012, 0.045, -0.1, 0, 0.1, 0x9a8a72, DRY);
      });
      // Schere
      for (const s of [-1, 1]) g.beam([0.22 - s * 0.012, 0.016, 0.08], [0.22 + s * 0.022, 0.016, -0.09], 0.007, C.stahl, STAHL).torus(0.026, 0.007, 0.22 - s * 0.03, 0.016, 0.105, C.rot, { snow: 0, rx: TAU / 4 });
    });
    // Drei Häuschen in Arbeit: Wände, Dachstuhl, Dach
    haeuschen(g, 0.94, 0, -0.1, 0.2, 0.92, 0xd98a5a, C.rot, 1);
    haeuschen(g, 0.98, 0, 0.14, -0.25, 0.8, 0x8fa9a0, C.rot, 2);
    vorlaeufig(g);
    lupe(g);
  });

  // Bord mit fertigen Häusern; die Lücke wartet
  g.box(2.5, 0.035, 0.26, x1 - 1.3, B + BORD, -Z + 0.16, C.holzHell, HOLZ);
  mal(3, (i) => g.beam([x1 - 0.2 - i * 1.1, B + BORD, -Z + 0.25], [x1 - 0.2 - i * 1.1, B + BORD - 0.17, -Z + 0.05], 0.014, C.eisen, STAHL));
  ([[0, 0xe0b04a, 0x7d3a2c, 4], [1, 0xc96f58, 0x4a535d, 4], [2, 0x8fa9a0, 0x8f4632, 3], [4, 0xe9e0cc, 0x7d3a2c, 4], [5, 0x9b4a38, 0x4a535d, 3]] as const).forEach(([i, a, b, f]) => haeuschen(g, x1 - 2.34 + i * 0.41, B + BORD + 0.035, -Z + 0.16, (r() - 0.5) * 0.3, 1, a, b, f));
}
/** Fertige Ecke für den großen Tisch von morgen. Acht Häuser stehen schon, ein Platz bleibt frei. */
function vorlaeufig(g: Geo): void {
  g.at(LUPE.x + 0.06, 0, -0.02, 0, () => {
    g.box(0.86, 0.05, 0.4, 0, 0, 0, 0xa8713c, HOLZ).box(0.82, 0.012, 0.36, 0, 0.048, 0, 0xe6edf6, { snow: 0, stuff: 'schnee' });
    g.box(0.82, 0.004, 0.05, 0, 0.06, 0.03, 0x5d6069, DRY);
    mal(8, (i) => haeuschen(g, -0.33 + (i % 4) * 0.18 + (i > 3 ? 0.05 : 0), 0.058, i > 3 ? 0.125 : -0.085, i > 3 ? 0 : (i - 2) * 0.12, 0.42, [0xe0b04a, 0xd98a92, 0x7fa9c4, 0x8fb08a, 0xd98a5a, 0xc9b4d8, 0xe9e0cc, 0xc96f58][i]!, C.rot, 4));
    mal(6, (i) => g.cone(0.022, 0.075, [-0.38, -0.24, 0.31, 0.38, 0.35, -0.38][i]!, 0.058, [0.14, -0.15, -0.13, -0.05, 0.1, -0.02][i]!, 0x35694a, DRY, 7));
    // Der rote Faden schaut heraus, daran ein Schild
    rohr(g, [[0.3, 0.062, 0.1], [0.345, 0.066, 0.15], [0.35, 0.064, 0.2], [0.33, 0.01, 0.24], [0.27, 0.006, 0.255], [0.2, 0.006, 0.245]], 0.005, 0xd0302a);
  });
}
/** Lupenlampe: Fuß an der Bankkante, zwei Arme, Leuchtring um die Linse */
function lupe(g: Geo): void {
  const x = LUPE.x + 0.66, h: V3 = [LUPE.x + 0.2, 0.36, 0.06];
  g.cyl(0.05, 0.06, 0.05, x, 0, -0.08, C.eisen, STAHL, 14);
  rohr(g, [[x, 0.04, -0.08], [x + 0.06, 0.34, -0.12], [h[0] + 0.15, 0.47, -0.02]], 0.013, C.creme, STAHL);
  g.ball(0.024, x + 0.06, 0.34, -0.12, C.messing, STAHL, 9).ball(0.022, h[0] + 0.15, 0.47, -0.02, C.messing, STAHL, 9).beam([h[0] + 0.15, 0.47, -0.02], [h[0] + 0.09, h[1] + 0.02, 0.05], 0.013, C.creme, STAHL);
  g.torus(0.115, 0.022, ...h, C.creme, { ...STAHL, rx: 1.02 }).torus(0.1, 0.011, h[0], h[1] - 0.012, h[2] - 0.004, 0xfff3d8, { snow: 0, glow: 2.6, rx: 1.02 });
}
/** Zweite Lupe am Tischrand. Sie steht genau über dem Klub im Modell: Hier soll man hinschauen. */
function zeigelupe(g: Geo): void {
  const m: V3 = [KLUB[0], KLUB[1] + 0.2, KLUB[2] + 0.17], f: V3 = [KLUB[0] + 0.3, TISCH.y - 0.02, TISCH.z + TISCH.d / 2 + 0.03];
  g.torus(0.13, 0.013, ...m, C.messing, { snow: 0, rx: -0.85 });
  g.box(0.09, 0.09, 0.07, f[0], f[1] - 0.05, f[2], C.eisen, STAHL).cyl(0.014, 0.014, 0.07, f[0], f[1] - 0.11, f[2] + 0.01, C.messing, STAHL, 8);
  rohr(g, [[f[0], f[1], f[2]], [f[0] + 0.02, f[1] + 0.2, f[2] - 0.05], [m[0] + 0.125, m[1] - 0.01, m[2] + 0.02]], 0.011, C.messing);
}

function kaffee(g: Geo): void {
  // Schränkchen links hinten, darüber Becher an Haken
  g.at(-X + 0.62, B, -Z + 0.27, 0, () => {
    g.box(1.0, 0.6, 0.44, 0, 0.02, 0, C.creme, HOLZ).box(1.06, 0.035, 0.48, 0, 0.62, 0, C.holz, HOLZ);
    for (const s of [-1, 1]) g.box(0.45, 0.5, 0.012, s * 0.24, 0.07, 0.224, 0xe2cfa0, HOLZ).ball(0.015, s * 0.05, 0.33, 0.24, C.messing, STAHL, 8);
    g.at(0, 0.655, 0, 0, () => {
      // Kocher mit Kanne
      g.cyl(0.1, 0.11, 0.05, -0.33, 0, -0.03, C.eisen, STAHL, 16).torus(0.07, 0.01, -0.33, 0.052, -0.03, 0xff6a2a, { snow: 0, rx: TAU / 4, glow: 1.8 });
      g.cyl(0.05, 0.085, 0.17, -0.33, 0.06, -0.03, C.blau, { snow: 0, stuff: 'metall' }, 18).cone(0.052, 0.04, -0.33, 0.23, -0.03, C.blau, { snow: 0, stuff: 'metall' }, 18).ball(0.013, -0.33, 0.275, -0.03, C.messing, STAHL, 8);
      rohr(g, [[-0.25, 0.1, -0.03], [-0.2, 0.16, -0.03], [-0.185, 0.22, -0.03]], 0.014, C.blau, STAHL); rohr(g, [[-0.385, 0.2, -0.03], [-0.45, 0.19, -0.03], [-0.45, 0.11, -0.03], [-0.41, 0.09, -0.03]], 0.01, C.eisen, STAHL);
      becher(g, -0.1, 0, 0.1, C.rot, 0.6); becher(g, 0.02, 0, 0.12, C.senf, -0.8); becher(g, 0.0, 0, -0.02, C.grün, 1.8);
      // Gugelhupf, ein Stück fehlt, und Kekse
      g.cyl(0.15, 0.13, 0.014, 0.29, 0, 0, 0xf4efe4, DRY, 20);
      mal(11, (i) => { const a = 0.5 + (i / 12) * TAU; g.ball(0.052, 0.29 + Math.cos(a) * 0.072, 0.055, Math.sin(a) * 0.072, 0xa8692f, { snow: 0, sy: 1.05 }, 9).ball(0.034, 0.29 + Math.cos(a) * 0.066, 0.09, Math.sin(a) * 0.066, 0xf6f1e6, DRY, 8); });
      mal(4, (i) => g.cyl(0.03, 0.03, 0.01, 0.13 + i * 0.035, 0.0 + (i % 2) * 0.01, 0.17, 0xc98a3e, DRY, 10));
    });
  });
  const y = B + 0.98, x = -X + 0.55;
  g.box(0.95, 0.06, 0.025, x + 0.02, y, -Z + 0.045, C.holz, HOLZ);
  mal(6, (i) => { const u = x - 0.36 + i * 0.152; g.beam([u, y + 0.02, -Z + 0.05], [u, y + 0.005, -Z + 0.1], 0.006, C.messing, STAHL); if (i !== 2) g.at(u, y - 0.105, -Z + 0.1, 0, () => becher(g, 0, 0, 0, [C.blau, C.creme, C.rot, C.rosa, C.grün, C.senf][i]!, 1.5)); });
}
/** Baupläne an der rechten Wand: links der Tisch, rechts die Reihenfolge Haus, Klub, Haus … */
function plaene(g: Geo): void {
  g.at(X - 0.035, B, 0, -TAU / 4, () => {
    // Lochwand mit Werkzeug
    g.box(0.9, 0.6, 0.02, -1.35, 0.76, 0, C.kork, HOLZ);
    const w = (x: number, y: number) => [-1.35 + x, 0.76 + y] as const;
    for (const [x, c] of [[-0.34, C.rot], [-0.26, C.senf], [-0.18, C.blau]] as const) { const [a, b] = w(x, 0.3); g.beam([a, b, 0.03], [a, b + 0.17, 0.03], 0.018, c, DRY).beam([a, b, 0.03], [a, b - 0.15, 0.03], 0.007, C.stahl, STAHL); }
    { const [a, b] = w(0.02, 0.14); g.beam([a, b, 0.03], [a, b + 0.3, 0.03], 0.013, C.holzHell, DRY).box(0.15, 0.055, 0.045, a, b + 0.29, 0.035, C.eisen, STAHL); }
    { const [a, b] = w(0.26, 0.2); platte(g, [[-0.12, 0], [0.14, 0.03], [0.14, 0.09], [-0.12, 0.12]], 0.006, a, b, 0.025, C.stahl, { stuff: 'metall' }); g.box(0.07, 0.14, 0.022, a - 0.14, b - 0.01, 0.03, C.holz, HOLZ); g.torus(0.05, 0.008, a, b + 0.24, 0.03, C.senf, DRY); }
    // Blaupause des Tischs: Ring, Straßen, See, Berg; daneben klein ein großes Auge
    g.box(1.12, 0.7, 0.008, 0.05, 0.75, 0, C.blaupause, DRY);
    const z = 0.012, L = (a: V3, b: V3, r = 0.0045) => g.beam(a, b, r, 0xdcebf8, DRY), u = (x: number, y: number): V3 => [0.05 + x, 1.12 + y, z];
    for (const [x0, y0, x1, y1] of [[-0.48, -0.28, 0.48, -0.28], [0.48, -0.28, 0.48, 0.28], [0.48, 0.28, -0.48, 0.28], [-0.48, 0.28, -0.48, -0.28], [-0.05, -0.08, -0.05, -0.2], [0.05, 0, 0.36, 0], [-0.15, 0, -0.36, 0]] as const) L(u(x0, y0), u(x1, y1));
    rohr(g, Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU, k = 1 / (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** 0.25; return u(Math.cos(a) * 0.4 * k, Math.sin(a) * 0.21 * k); }), 0.005, 0xdcebf8);
    kreis(16, 0.08, (x, y, a) => L(u(-0.05 + x, y), u(-0.05 + Math.cos(a + 0.4) * 0.08, Math.sin(a + 0.4) * 0.08)));
    kreis(16, 0.075, (x, y, a) => L(u(0.27 + x, -0.12 + y * 0.6), u(0.27 + Math.cos(a + 0.4) * 0.075, -0.12 + Math.sin(a + 0.4) * 0.045)));
    L(u(0.17, 0.08), u(0.27, 0.19)); L(u(0.27, 0.19), u(0.35, 0.08));
    for (const [x, y] of [[-0.54, 0.33], [0.54, 0.33], [-0.54, -0.35], [0.54, -0.35]] as const) g.cyl(0.013, 0.013, 0.014, 0.05 + x, 1.1 + y, 0.008, C.rot, { snow: 0, rx: TAU / 4 }, 10);
    // Zettel: Haus im Haus im Haus
    g.box(0.44, 0.5, 0.006, 0.98, 0.9, 0.0, C.papier, { snow: 0, rz: 0.03 });
    mal(4, (i) => { const k = 0.34 * 0.52 ** i, y = 0.95 + 0.02 * i; for (const [a, b] of [[[-k / 2, 0], [k / 2, 0]], [[k / 2, 0], [k / 2, k * 0.7]], [[k / 2, k * 0.7], [0, k * 1.12]], [[0, k * 1.12], [-k / 2, k * 0.7]], [[-k / 2, k * 0.7], [-k / 2, 0]]] as const) g.beam([0.98 + a[0], y + a[1], 0.01], [0.98 + b[0], y + b[1], 0.01], 0.004, i === 3 ? C.rot : C.tinte, DRY); });
  });
}
function plaetze(g: Geo): void {
  // Sechs Plätze, keiner wie der andere
  const bein = (x: number, z: number, h: number, c: number, r = 0.13) => kreis(4, r, (a, b) => g.beam([x + a * 1.15, B, z + b * 1.15], [x + a * 0.75, B + h, z + b * 0.75], 0.017, c, HOLZ));
  const v = Z - 0.32;
  bein(-1.75, v, 0.34, C.holz); g.cyl(0.18, 0.18, 0.035, -1.75, B + 0.34, v, C.rot, DRY, 18);
  // Farbeimer mit Kissen
  g.cyl(0.17, 0.15, 0.33, 1.72, B, v, C.stahl, STAHL, 18).box(0.06, 0.12, 0.01, 1.66, B + 0.2, v + 0.158, C.blau, DRY).cyl(0.18, 0.17, 0.06, 1.72, B + 0.33, v, C.senf, STOFF, 18);
  // Hoher Stuhl für Kinder mit Tritt
  g.at(0.18, B, v + 0.03, 0.15, () => { for (const s of [-1, 1]) for (const q of [-1, 1]) g.beam([s * 0.17, 0, q * 0.17], [s * 0.12, 0.5, q * 0.12], 0.017, C.grün, HOLZ); g.box(0.3, 0.035, 0.3, 0, 0.5, 0, C.grün, HOLZ).box(0.26, 0.03, 0.12, 0, 0.24, -0.19, C.grün, HOLZ).box(0.3, 0.07, 0.025, 0, 0.72, 0.14, C.grün, HOLZ); for (const s of [-1, 1]) g.box(0.03, 0.28, 0.025, s * 0.12, 0.52, 0.14, C.grün, HOLZ); });
  // Schulstuhl vor der Werkbank, Bücherstapel mit Kissen links
  g.at(0.38, B, -Z + 0.78, 2.7, () => { for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.03, q < 0 ? 0.78 : 0.36, 0.03, s * 0.14, 0, q * 0.14, C.holz, HOLZ); g.box(0.34, 0.03, 0.34, 0, 0.36, 0, C.holzHell, HOLZ).box(0.31, 0.16, 0.02, 0, 0.6, -0.14, C.holzHell, HOLZ); });
  mal(5, (i) => g.box(0.32 - (i % 2) * 0.03, 0.062, 0.25, -X + 0.27, B + i * 0.064, -0.95, [C.rot, C.täfelung, C.senf, C.grün, 0x7a4a5a][i]!, { snow: 0, ry: (i % 3) * 0.12 - 0.1 }).box(0.29, 0.046, 0.235, -X + 0.285, B + 0.008 + i * 0.064, -0.945, C.papier, { snow: 0, ry: (i % 3) * 0.12 - 0.1 }));
  g.box(0.33, 0.06, 0.3, -X + 0.28, B + 0.32, -0.95, C.rosa, STOFF);
  // Läufer vor dem Tisch, Späne am Boden
  g.box(2.9, 0.012, 0.6, -0.1, B, v - 0.03, 0x8c3f3a, STOFF); for (const s of [-1, 1]) g.box(2.9, 0.004, 0.05, -0.1, B + 0.012, v - 0.03 + s * 0.22, C.creme, STOFF);
  const r = makeRng(77);
  mal(40, (i) => g.box(0.02 + r() * 0.04, 0.004, 0.012, BANK.x0 + r() * 2.4, B + 0.001, -Z + 0.56 + r() * 0.3, [C.holzHell, C.papier, C.creme][i % 3]!, { snow: 0, ry: r() * 6 }));
  // Unter der Anlage: Kisten für später
  for (const [x, z, c, ry] of [[-1.3, 0.3, 0xb98a58, 0.1], [-0.5, 0.5, 0x9a6b3f, -0.15], [0.9, 0.35, 0xb98a58, 0.05]] as const) g.at(x, B, z, ry, () => { kiste(g, 0.6, 0.32, 0.44, c); g.box(0.5, 0.2, 0.34, 0, 0.05, 0, 0x35694a, DRY); });
  // Mäntel und Schals an der linken Wand
  g.at(-X + 0.05, B, 0.95, TAU / 4, () => {
    g.box(1.3, 0.09, 0.03, 0, 1.2, 0, C.holz, HOLZ);
    mantel(g, -0.46, 0x4a6a86, C.creme); mantel(g, 0.5, 0x8c3f3a, C.senf);
    mal(5, (i) => g.beam([-0.48 + i * 0.245, 1.24, 0.01], [-0.48 + i * 0.245, 1.26, 0.09], 0.01, C.messing, STAHL));
    g.cyl(0.03, 0.035, 0.5, 0.2, 0.74, 0.07, C.senf, STOFF, 8).cyl(0.03, 0.035, 0.36, 0.26, 0.88, 0.09, C.senf, STOFF, 8).torus(0.05, 0.025, 0.23, 1.23, 0.08, C.senf, STOFF);
  });
}
/** Mantel am Haken: Schultern, hängende Ärmel, Kragen, Knopfleiste */
function mantel(g: Geo, x: number, c: number, kragen: number): void {
  g.at(x, 0.1, 0.1, 0, () => {
    g.cyl(0.1, 0.165, 0.54, 0, 0.5, 0, c, { ...STOFF, sz: 0.5 }, 16).ball(0.105, 0, 1.04, 0, c, { ...STOFF, sx: 1.25, sy: 0.75, sz: 0.55 }, 14);
    for (const s of [-1, 1]) rohr(g, [[s * 0.1, 1.04, 0], [s * 0.165, 0.9, 0.012], [s * 0.185, 0.68, 0.02]], 0.036, c, STOFF), g.ball(0.036, s * 0.165, 0.9, 0.012, c, STOFF, 8).cyl(0.041, 0.041, 0.04, s * 0.186, 0.655, 0.02, kragen, STOFF, 10).box(0.075, 0.05, 0.012, s * 0.075, 0.68, 0.072, c, STOFF);
    g.torus(0.058, 0.022, 0, 1.115, 0.005, kragen, { ...STOFF, rx: TAU / 4 }).box(0.012, 0.46, 0.008, 0.012, 0.54, 0.07, kragen, { ...STOFF, rx: -0.06 });
    mal(4, (i) => g.ball(0.011, -0.012, 0.62 + i * 0.105, 0.078 - i * 0.007, C.messing, DRY, 7));
  });
}
function lampen(g: Geo): void {
  for (const { x, y, z } of LAMPEN) {
    // Schwanenhals von der Mauerkrone, so bleibt der Blick auf die Platte frei
    rohr(g, [[x, KRONE - 0.35, -Z], [x, KRONE - 0.1, -Z + 0.1], [x, KRONE + 0.1, -Z + 0.45], [x, KRONE + 0.17, -Z + 0.95], [x, KRONE + 0.14, z - 0.22], [x, KRONE + 0.05, z - 0.06], [x, y + 0.2, z]], 0.02, C.messing);
    g.cyl(0.07, 0.07, 0.03, x, KRONE - 0.37, -Z + 0.03, C.messing, { snow: 0, rx: TAU / 4 }, 14);
    g.add(schirm, x, y, z, 1, 1, 1, C.email, DRY).torus(0.262, 0.009, x, y, z, C.creme, { snow: 0, rx: TAU / 4 }).cyl(0.04, 0.05, 0.08, x, y + 0.17, z, C.messing, DRY, 12);
  }
}
/** Emailleschirm, innen weiß durch die Birne davor */
const schirm = new THREE.LatheGeometry([[0.26, 0], [0.25, 0.04], [0.19, 0.11], [0.09, 0.16], [0.04, 0.19], [0.036, 0.185], [0.085, 0.15], [0.18, 0.1], [0.24, 0.035], [0.258, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 26).toNonIndexed();
function uhr(g: Geo): void {
  g.cyl(UHR.r + 0.035, UHR.r + 0.035, 0.05, UHR.x, UHR.y - 0.025, UHR.z, C.holz, { ...HOLZ, rx: TAU / 4 }, 30).cyl(UHR.r, UHR.r, 0.012, UHR.x, UHR.y - 0.006, UHR.z + 0.028, 0xfbf4e2, { snow: 0, rx: TAU / 4 }, 30);
  mal(12, (i) => { const a = (i / 12) * TAU, k = i % 3 ? 0.9 : 0.83; g.beam([UHR.x + Math.sin(a) * UHR.r * 0.94, UHR.y + Math.cos(a) * UHR.r * 0.94, UHR.z + 0.036], [UHR.x + Math.sin(a) * UHR.r * k, UHR.y + Math.cos(a) * UHR.r * k, UHR.z + 0.036], i % 3 ? 0.004 : 0.008, C.tinte, DRY); });
}
const zeiger = (l: number, r: number) => (g: Geo): void => void g.beam([0, -0.03, 0], [0, l, 0], r, C.tinte, DRY).cyl(0.014, 0.014, 0.012, 0, -0.006, 0, C.messing, { ...STAHL, rx: TAU / 4 }, 10);

/** Ihre Katze schaut über die Kante, wenn die große es tut. */
function katze(g: Geo): void {
  const F = 0xc0702f, H = 0xf2dcb8;
  g.ball(0.17, 0, 0, 0, F, { snow: 0, sy: 0.88 }, 18).ball(0.25, 0.13, -0.33, 0, F, { snow: 0, sy: 1.2 }, 16);
  for (const s of [-1, 1]) {
    g.cone(0.07, 0.15, 0.0, 0.09, s * 0.1, F, { snow: 0, rx: s * 0.22 }, 12).cone(0.04, 0.1, -0.022, 0.1, s * 0.1, 0xe39a86, { snow: 0, rx: s * 0.22 }, 10);
    g.ball(0.036, -0.138, 0.032, s * 0.067, 0xe6b73a, DRY, 12).ball(0.02, -0.166, 0.032, s * 0.069, 0x17120f, { snow: 0, sz: 0.5, sy: 1.3 }, 10).ball(0.006, -0.182, 0.044, s * 0.069, 0xffffff, DRY, 6);
    g.ball(0.045, -0.145, -0.05, s * 0.03, H, DRY, 12);
    mal(3, (i) => g.beam([-0.16, -0.045, s * 0.05], [-0.15, -0.02 - i * 0.022, s * 0.19], 0.0025, 0xfff6e6, DRY));
    g.ball(0.05, -0.17, -0.26, s * 0.1, H, { snow: 0, sy: 0.75, sx: 1.2 }, 12);
  }
  g.ball(0.015, -0.186, -0.026, 0, 0xd9776a, { snow: 0, sz: 1.4 }, 8);
  mal(3, (i) => g.box(0.06, 0.012, 0.018, -0.085 - i * 0.0, 0.125 - Math.abs(i - 1) * 0.012, (i - 1) * 0.045, 0x8a4a1c, { snow: 0, rz: 0.75 }));
}

const area = { x0: -AUSSEN.x - 0.1, x1: AUSSEN.x + 0.1, z0: -AUSSEN.z - 0.1, z1: AUSSEN.z + 0.1 } as const;
const leer = { lamps: [], windows: [], smokes: [] } as const;

/** Ragt über die Mauer und ist von überall zu sehen. */
export const krone: Model<Stand> = {
  name: 'modellbauklub-krone', area: { ...area, top: TISCH.y + 2.35 }, ...leer,
  base: (g) => { kroneBase(g); bogenBase(g); },
  detail: (g) => { kroneDetail(g); bogenDetail(g); },
  parts: [{ name: 'sonne', at: [0, 0, 0], draw: sonne }, { name: 'mond', at: [0, 0, 0], draw: mond }],
  pose: ({ stunde }) => himmel(stunde),
  // Vorn zum Betrachter, hinten zum Markt
  signs: [{ z: SCHRIFT.z, ry: 0 }, { z: SCHRIFT.z - 0.09, ry: Math.PI }].map(({ z, ry }) => ({ text: 'KLEINE WELT', w: SCHRIFT.w, h: SCHRIFT.h, at: [SCHRIFT.x, SCHRIFT.y, z] as V3, ry, o: { bg: '#23415c', fg: '#ffe2a0', px: 110, lamp: 1.6 } })),
};
/** Mauern, Tisch, Werkbank, Lampen, Uhr, Katze */
export const werkstatt: Model<Stand> = {
  name: 'modellbauklub-werkstatt', area: { ...area, top: KRONE + 0.25 }, ...leer,
  base: (g) => { waende(g); tisch(g); },
  detail: (g) => { lampen(g); uhr(g); werkbank(g); },
  parts: [
    { name: 'stunde', at: [UHR.x, UHR.y, UHR.z + 0.045], draw: zeiger(0.115, 0.011) },
    { name: 'minute', at: [UHR.x, UHR.y, UHR.z + 0.055], draw: zeiger(0.18, 0.0075) },
    ...LAMPEN.map((l, i) => ({ name: `birne${i}`, at: [l.x, l.y, l.z] as V3, draw: birne })),
    { name: 'katze', at: [138 * K + 0.02, B, TISCH.z + 19 * K], draw: katze },
  ],
  pose: ({ stunde, licht, katze: t }) => ({
    stunde: { rz: (-stunde / 12) * TAU },
    minute: { rz: -(stunde % 1) * TAU },
    ...Object.fromEntries(LAMPEN.map((_, i) => [`birne${i}`, { show: licht }])),
    katze: { show: t >= 0, y: 0.4 + 0.62 * Math.min(1, t / 5) * Math.min(1, Math.max(0, (33 - t) / 5)), ry: Math.sin(t * 0.5) * 0.4 },
  }),
  signs: [
    { text: 'NOCH ZU BAUEN\nBerg: steht\nKlub: steht\nKlub im Klub: fast', w: 0.84, h: 0.5, at: [-0.43, B + 1.3, -Z + 0.055], ry: 0, o: { bg: '#24423a', fg: '#f4f0e2', px: 300 } },
    { text: 'dich,', w: 0.15, h: 0.075, at: [LUPE.x + 0.2, B + BANK.y + 0.045, BANK.z + 0.24], ry: 0, rx: -0.75, o: { bg: '#f6eddb', fg: '#2a211d', border: '#c8302a', px: 700 } },
    { text: 'VORLÄUFIG', w: 0.3, h: 0.036, at: [LUPE.x - 0.1, B + BANK.y + 0.026, BANK.z + 0.183], ry: 0, o: { bg: '#d9a441', fg: '#2a211d', border: '', px: 420 } },
  ],
};
/** Kaffeeecke, Pläne, Garderobe, Fenster und Sitzplätze */
export const einrichtung: Model<Stand> = {
  name: 'modellbauklub-einrichtung', area: { ...area, top: KRONE }, ...leer,
  base: () => {},
  detail: (g) => {
    kaffee(g); plaene(g); plaetze(g); zeigelupe(g);
    fenster(g, -X, -0.35, TAU / 4);
    for (const x of [-1.6, 0, 1.6]) fenster(g, x, Z, Math.PI);
  },
  parts: [], pose: () => ({}),
  signs: [{ text: 'GEMALT: 1 TISCH', w: 0.6, h: 0.06, at: [X - 0.02, B + 0.8, 0.05], ry: -TAU / 4, o: { bg: '#2f5f94', fg: '#dcebf8', border: '', px: 300 } }],
};
function birne(g: Geo): void {
  g.ball(0.085, 0, 0.055, 0, 0xffe0a4, { snow: 0, glow: 3.4 }, 14);
}
