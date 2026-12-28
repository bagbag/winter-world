import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { boden } from './boden.ts';
import { DRY, F, LAGE, Netz, bogen, brocken, efeu, gerade, kette, mauer, relief, scheit, schnur, wurf, type Loch, type Mauer } from './kit.ts';
import type { Stand } from './zustand.ts';

/*
 * Palas im Rahmen der Ruine: Der Treppengiebel mit Kamin steht noch, Westwand und Front sind eingestürzt.
 * In der trockenen Ecke unter dem Dachrest hat sich jemand eingerichtet. Wer, bleibt offen.
 */
const X0 = 0.3, X1 = 6.1, Z0 = -5, Z1 = -2.4, DICK = 0.5, FIRST = 3.2;
const GIEBEL = gerade(X0 - 0.9, Z0, X1 + DICK / 2, Z0, DICK), OST = gerade(X1, Z1 + 0.2, X1, Z0 + DICK / 2, DICK), WEST = gerade(X0, Z0 + DICK / 2, X0, Z1, DICK), FRONT = gerade(X0 - 0.244, Z1, X1 - DICK / 2, Z1, DICK);
/** x in u der jeweiligen Wand */
const gu = (x: number): number => x - X0 + 0.9;
const giebelhoch = (u: number): number => {
  const x = u + X0 - 0.9, d = Math.abs(x - FIRST);
  // Links abgebrochen, rechts die Stufen des Treppengiebels
  if (x < 2.15) return [0.9, 1.7, 2.5, 3.7, 4.2, 4.5][Math.min(5, Math.max(0, Math.floor((x + 0.6) / 0.46)))]!;
  return 7.2 - Math.floor(Math.max(0, d - 0.35) / 0.62) * LAGE * 2;
};
const BOGEN = { r: 0.36, x: [1.5, 4.85] as const, v0: LAGE * 5, v1: LAGE * 9 };
const FENSTER: readonly Loch[] = BOGEN.x.map((x) => ({ u0: gu(x - BOGEN.r), u1: gu(x + BOGEN.r), v0: BOGEN.v0, v1: BOGEN.v1 }));
const fuss = (w: ReturnType<typeof gerade>) => (u: number): number => { const p = w.at(u, 0, 0), q = w.at(u, 0, 1); return Math.min(boden(p[0], p[2]), boden(q[0], q[2])) - 0.35; };
export const HERD = { x: FIRST, w: 1.5, z: Z0 + DICK / 2 } as const;

const WAENDE: readonly Mauer[] = [
  { at: (u, v, s, p) => GIEBEL.at(u, v, 1 - s, p), u0: 0, u1: GIEBEL.lang, krone: giebelhoch, fuss: fuss(GIEBEL), stein: 0.62, keim: 3, loch: FENSTER },
  { at: OST.at, u0: 0, u1: OST.lang, krone: (u) => (u < 0.7 ? 1.3 : u < 1.25 ? 2.1 : u < 1.6 ? 2.9 : 3.6), fuss: fuss(OST), stein: 0.6, keim: 5 },
  // Knapp tiefer: An den Ecken lägen die Kronen sonst in einer Ebene.
  { at: (u, v, s, p) => WEST.at(u, v - 0.006, s, p), u0: 0, u1: WEST.lang, krone: (u) => [1.3, 0.9, 0.5, 0.9][Math.min(3, Math.floor(u / 0.6))]!, fuss: fuss(WEST), stein: 0.6, keim: 7 },
  // Front: niedriger Rest, in der Mitte offen zum Feuer hin
  { at: FRONT.at, u0: 0, u1: FRONT.lang, krone: (u) => [0.9, 1.3, 0.9, 0.5, -1, -1, -1, 0.5, 0.9, 0.9][Math.min(9, Math.floor(u / 0.57))]!, fuss: () => -0.35, stein: 0.57, keim: 9 },
];

const grund = (g: Geo): void => {
  for (const w of WAENDE) mauer(g, w);
  // Fensterbögen
  for (const x of BOGEN.x) {
    const y = BOGEN.v1 - 0.5;
    bogen(g, x, y, Z0, BOGEN.r - 0.02, 0.17, DICK + 0.12, { halb: BOGEN.r + 0.02, hoch: 0.52 }, 7);
    g.box(0.98, 0.12, DICK + 0.24, x, BOGEN.v0 - 0.1, Z0, F.werkstein);
  }
  g.box(0.09, 1.15, 0.12, BOGEN.x[1], BOGEN.v0, Z0, F.werkstein); // Mittelsäule nur im heilen Fenster
  // Hallenboden
  g.box(X1 - X0 - 0.3, 0.5, Z1 - Z0 - 0.3, (X0 + X1) / 2, -0.46, (Z0 + Z1) / 2, F.stein[4]!, { snow: 0.75 });
  kamin(g);
  dachrest(g);
  // Schlafecke: Flickendecke als Vorhang, von weitem ein Farbtupfer
  vorhang(g);
  efeu(g, GIEBEL.at, efeuGiebel, 130, 0.3, 31, 1);
};
const efeuGiebel = (r: (k: number) => number): readonly [number, number] | null => {
  const v = r(0) ** 1.3 * 4.6, u = 0.75 + (r(1) - 0.5) * (1.5 - v * 0.2) + v * 0.16;
  return u > 0.05 && v < giebelhoch(u) + 0.1 && !FENSTER.some((l) => u > l.u0 - 0.1 && u < l.u1 + 0.1 && v > l.v0 && v < l.v1) ? [u, v] : null;
};

function kamin(g: Geo): void {
  const { x, w, z } = HERD, n = new Netz();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) g.box(0.3, 0.38, 0.62, x + s * (w / 2 - 0.13), 0.04 + i * 0.39, z + 0.31, i % 2 ? F.werkstein : F.werksteinDunkel, { snow: 0.1 });
    g.box(0.36, 0.14, 0.7, x + s * (w / 2 - 0.13), 1.2, z + 0.35, F.werkstein, { snow: 0.1 });
  }
  g.box(w + 0.24, 0.24, 0.78, x, 1.34, z + 0.38, F.werkstein, { snow: 0.5 });
  // Rauchhaube
  n.block([[x - w / 2, 1.58, z + 0.66], [x + w / 2, 1.58, z + 0.66], [x + 0.4, 3.3, z + 0.2], [x - 0.4, 3.3, z + 0.2], [x - w / 2, 1.58, z - 0.02], [x + w / 2, 1.58, z - 0.02], [x + 0.4, 3.3, z - 0.02], [x - 0.4, 3.3, z - 0.02]], F.stein[2]!);
  n.in(g, { snow: 0.3 });
  g.box(w - 0.5, 1.18, 0.02, x, 0.04, z + 0.05, F.russ, DRY);
  g.box(w + 0.3, 0.1, 1.05, x, 0.02, z + 0.5, F.werksteinDunkel, { snow: 0.1 });
  // Schornstein auf dem Giebel, letzte Lage lückenhaft
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    if (i === 4 && s > 0) continue;
    g.box(0.43, 0.29, 0.66, x + s * 0.215, 7.2 + i * 0.3, Z0, F.stein[(i * 2 + (s > 0 ? 1 : 0)) % 6]!, { snow: i > 2 ? 1 : 0.4 });
  }
  g.box(1.02, 0.12, 0.8, x, 8.094, Z0, F.werkstein);
}

/** Drei Sparren und ein paar Schindeln vom Ostdach */
const DACH = { u: [X1 + 0.34, 3.5] as const, o: [FIRST + 0.35, 6.05] as const, z: [Z0 + 0.4, -3.95, -3.2] as const };
const aufDach = (t: number, hoch: number, z: number): readonly [number, number, number] => [DACH.u[0] + (DACH.o[0] - DACH.u[0]) * t + hoch * 0.69, DACH.u[1] + (DACH.o[1] - DACH.u[1]) * t + hoch * 0.72, z];
function dachrest(g: Geo): void {
  const o = { snow: 0.5 };
  g.beam([DACH.o[0], DACH.o[1] - 0.06, Z0], [DACH.o[0], DACH.o[1] - 0.06, -2.75], 0.1, F.brettDunkel, o);
  // Ständer, der den First hält
  g.beam([DACH.o[0], 0, -3.05], [DACH.o[0], DACH.o[1] - 0.1, -3.05], 0.09, F.brettDunkel, { snow: 0.1 });
  g.beam([DACH.o[0], 5, -3.05], [DACH.o[0] + 0.72, 5.36, -3.2], 0.06, F.brettDunkel, { snow: 0.1 });
  for (const z of DACH.z) g.beam(aufDach(0, 0.02, z), aufDach(1.04, 0.02, z), 0.075, F.brettDunkel, o);
  // Kehlbalken mit Bohlen: Rest des Obergeschosses, trockener Platz darunter
  for (const z of DACH.z) g.beam([DACH.o[0] - 0.02, 3.02, z], [X1 - 0.1, 3.02, z], 0.085, F.brettDunkel, { snow: 0.3 });
  const n = new Netz(), weiss = new Netz();
  for (let i = 0; i < 7; i++) n.block([[3.75 + i * 0.29, 3.1, Z0 + 0.27], [4.02 + i * 0.29, 3.1, Z0 + 0.27], [4.02 + i * 0.29, 3.1, -3 + wurf(i, 41) * 0.4], [3.75 + i * 0.29, 3.1, -3 + wurf(i, 41) * 0.4], [3.75 + i * 0.29, 3.16, Z0 + 0.27], [4.02 + i * 0.29, 3.16, Z0 + 0.27], [4.02 + i * 0.29, 3.16, -3 + wurf(i, 41) * 0.4], [3.75 + i * 0.29, 3.16, -3 + wurf(i, 41) * 0.4]], [F.brett, 0x7a5636][i % 2]!);
  // Schindeln: unten dicht, nach oben und vorn lückig
  for (let r = 0; r < 9; r++) for (let k = 0; k < 6; k++) {
    if (wurf(r, k + 50) < (r / 9) * 0.55 + (k / 6) * 0.35 - 0.2) continue;
    const t0 = r / 9.2, t1 = t0 + 0.135, z0 = Z0 + 0.27 + k * 0.33 + (r % 2) * 0.006, z1 = z0 + 0.315, h = 0.09 + (r % 2) * 0.012;
    const lage = (net: Netz, a: number, b: number, c: number, ein = 0): void => net.block([aufDach(t0, a + 0.05, z0 + ein), aufDach(t0, a + 0.05, z1 - ein), aufDach(t1, a, z1 - ein), aufDach(t1, a, z0 + ein), aufDach(t0, b + 0.05, z0 + ein), aufDach(t0, b + 0.05, z1 - ein), aufDach(t1, b, z1 - ein), aufDach(t1, b, z0 + ein)], c);
    lage(n, h, h + 0.035, [0x6d5440, 0x7c614a, 0x5d4736][Math.floor(wurf(k, r + 70) * 3)]!);
    if (wurf(r, k + 90) > 0.22) lage(weiss, h + 0.035, h + 0.1 + wurf(r + 3, k) * 0.04, F.schnee, 0.009);
  }
  n.in(g, { snow: 0.2 });
  weiss.in(g);
}

const FLICKEN = [0xa8483c, 0xe2d4b6, 0x547590, 0xbf9550, 0x5f7d60, 0xb9806a] as const, NISCHE = { x0: 3.72, x1: 5.55, z: -3.5, y: 1.95 } as const;
function vorhang(g: Geo): void {
  const n = new Netz(), s = 7, r = 6, x = (i: number): number => NISCHE.x0 + 0.36 + (i * (NISCHE.x1 - NISCHE.x0 - 0.4)) / s, z = (i: number, j: number): number => NISCHE.z + (i % 2 ? 0.055 : -0.03) * (0.4 + (j / r) * 0.8);
  for (let i = 0; i < s; i++) for (let j = 0; j < r; j++) {
    const y0 = NISCHE.y - (j * (NISCHE.y - 0.3)) / r, y1 = NISCHE.y - ((j + 1) * (NISCHE.y - 0.3)) / r, c = FLICKEN[Math.floor(wurf(i, j + 12) * FLICKEN.length)]!;
    for (const w of [-9, 9]) n.viereck([x(i), y0, z(i, j) - w * 0.001], [x(i + 1), y0, z(i + 1, j) - w * 0.001], [x(i + 1), y1, z(i + 1, j + 1) - w * 0.001], [x(i), y1, z(i, j + 1) - w * 0.001], c, [0, 1, NISCHE.z + w]);
  }
  n.in(g, { snow: 0.05 });
  g.beam([NISCHE.x0 - 0.2, NISCHE.y + 0.02, NISCHE.z], [X1 - 0.2, NISCHE.y + 0.02, NISCHE.z], 0.022, F.brettHell, DRY);
}

const nah = (g: Geo): void => {
  const { x, z } = HERD;
  for (const w of WAENDE) relief(g, w);
  // Bodenplatten, zur Feuerstelle hin gefegt
  const n = new Netz();
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
    const a = X0 + 0.32 + i * 0.585 + (j % 2) * 0.1, b = Z0 + 0.34 + j * 0.55, q = wurf(i, j + 200);
    if (q < 0.1 || a > X1 - 0.8) continue;
    const h = 0.05 + q * 0.025;
    n.viereck([a, h, b], [a + 0.55, h, b], [a + 0.55, h, b + 0.51], [a, h, b + 0.51], F.stein[Math.floor(q * 5.9)]!, [a, -1, b]);
  }
  n.in(g, { snow: 0.3 });
  // Herd: Glut, Kessel am Schwenkarm, Schürhaken
  for (let i = 0; i < 9; i++) g.ball(0.05 + wurf(i, 1) * 0.05, x - 0.22 + wurf(i, 2) * 0.44, 0.13, z + 0.26 + wurf(i, 3) * 0.26, i % 3 ? F.glut : F.russ, i % 3 ? { glow: -1.5, snow: 0, sy: 0.6 } : { snow: 0, sy: 0.6 }, 6);
  scheit(g, x - 0.05, 0.17, z + 0.42, 0.055, 0.62, { ry: 1.3, snow: 0 });
  g.beam([x - 0.52, 1.02, z + 0.12], [x + 0.06, 1.02, z + 0.4], 0.02, F.eisen, DRY); g.beam([x, 1.02, z + 0.38], [x, 0.7, z + 0.38], 0.01, F.eisen, DRY);
  g.ball(0.19, x, 0.5, z + 0.38, F.eisen, { snow: 0, sy: 0.85 }, 12); g.cyl(0.15, 0.17, 0.06, x, 0.6, z + 0.38, F.eisen, DRY, 12); g.torus(0.15, 0.012, x, 0.68, z + 0.38, F.eisen, DRY);
  g.beam([x + 0.56, 0.1, z + 0.72], [x + 0.5, 1.05, z + 0.7], 0.014, F.eisen, DRY);
  // Auf dem Sims
  g.cyl(0.05, 0.06, 0.16, x - 0.5, 1.58, z + 0.6, F.blau, DRY, 10); g.beam([x - 0.5, 1.72, z + 0.6], [x - 0.43, 1.98, z + 0.6], 0.008, 0x3b6a3a, DRY);
  for (let i = 0; i < 4; i++) g.ball(0.028, x - 0.44 + (i % 2) * 0.05 - 0.02, 1.86 + i * 0.035, z + 0.61, F.rot, DRY, 6);
  for (let i = 0; i < 3; i++) g.box(0.055, 0.24 - i * 0.03, 0.17, x + 0.32 + i * 0.065, 1.58, z + 0.6, [F.rot, 0x4f7a56, F.senf][i]!, { rz: i === 2 ? 0.2 : 0, snow: 0 });
  // Hocker, darauf ein Becher, der noch dampft
  hocker(g, BECHER[0], BECHER[2] + 0.02, 0.42);
  g.cyl(0.055, 0.048, 0.11, BECHER[0], 0.46, BECHER[2], F.rot, DRY, 10); g.cyl(0.046, 0.046, 0.004, BECHER[0], 0.568, BECHER[2], 0x3a2216, DRY, 10); g.torus(0.032, 0.01, BECHER[0] + 0.065, 0.515, BECHER[2], F.rot, DRY);
  // Lehnstuhl mit Kissen und angefangenem Strickzeug
  g.at(x - 0.92, 0.05, z + 1.42, 2.6, () => {
    for (const [a, b, h] of [[-0.24, -0.22, 1], [0.24, -0.22, 1], [-0.24, 0.22, 0.42], [0.24, 0.22, 0.42]] as const) g.cyl(0.028, 0.032, h, a, 0, b, F.brett, DRY, 6);
    g.box(0.54, 0.05, 0.5, 0, 0.4, 0, F.brettHell, DRY);
    for (const y of [0.6, 0.75, 0.9]) g.box(0.46, 0.07, 0.03, 0, y, -0.22, F.brettHell, DRY);
    g.ball(0.22, 0, 0.49, 0.01, F.rot, { snow: 0, sy: 0.34 }, 10);
    g.ball(0.085, 0.1, 0.61, 0.06, F.senf, DRY, 9);
    for (const s of [-1, 1]) g.beam([0.1, 0.62, 0.06], [0.1 + s * 0.13, 0.78, 0.0], 0.008, F.brettHell, DRY);
    // Der Schal ist schon bis zum Boden gestrickt.
    for (let i = 0; i < 7; i++) g.box(0.15, 0.075, 0.02, -0.12, 0.44 - i * 0.075 - 0.02, 0.26, i % 2 ? F.creme : F.senf, DRY);
    for (let i = 0; i < 6; i++) g.box(0.146, 0.02, 0.08, -0.12, 0.012, 0.3 + i * 0.08, i % 2 ? F.senf : F.creme, DRY);
  });
  // Schlafecke: Strohsack, Kissen und ein Paar Stiefel unter dem Vorhang
  g.box(1.6, 0.16, 0.8, 4.75, 0.06, -4.25, F.stroh, DRY); g.box(1.5, 0.09, 0.76, 4.8, 0.22, -4.25, F.creme, DRY); g.ball(0.26, 5.3, 0.38, -4.25, 0xf4efe4, { snow: 0, sy: 0.42, sz: 1.2 }, 10);
  for (const s of [-1, 1]) {
    g.cyl(0.07, 0.065, 0.24, 4.42 + s * 0.095, 0.07, NISCHE.z + 0.06, 0x6a4028, DRY, 9); g.ball(0.075, 4.42 + s * 0.1, 0.12, NISCHE.z + 0.16, 0x6a4028, { snow: 0, sz: 1.5, sy: 0.8 }, 9);
    g.torus(0.068, 0.02, 4.42 + s * 0.095, 0.31, NISCHE.z + 0.06, F.creme, { rx: Math.PI / 2, snow: 0 });
  }
  for (let i = 0; i < 6; i++) g.torus(0.032, 0.007, 4.15 + i * 0.25, NISCHE.y + 0.01, NISCHE.z, F.eisen, { ry: Math.PI / 2, snow: 0 });
  // Kräuter und Zwiebeln trocknen unter den Bohlen
  for (let i = 0; i < 5; i++) { const a = 3.95 + i * 0.36; g.beam([a, 2.95, -3.2], [a, 2.66, -3.2], 0.006, 0xcdb084, DRY); g.cone(0.085, -0.26, a, 2.7, -3.2, i % 2 ? 0x5d7a45 : 0xb9853f, DRY, 7); }
  // Kleine Leine mit Papiersternen über dem Vorhang: hier wird Weihnachten gefeiert
  const s = schnur([NISCHE.x0 - 0.1, 2.5, -3.1], [X1 - 0.27, 2.45, -3.12], 0.16, 7);
  kette(g, s, 0.007, 0xcdb084, DRY);
  for (let i = 1; i < 7; i++) for (const w of [0, Math.PI / 3]) g.cyl(0.075, 0.075, 0.012, s[i]![0], s[i]![1] - 0.1, s[i]![2] + w * 0.01, i % 2 ? F.creme : F.senf, { rx: Math.PI / 2, rz: w, snow: 0 }, 3);
  efeu(g, GIEBEL.at, efeuGiebel, 330, 0.17, 33, 1);
  // Gestürzte Steine, wo Westwand und Front lagen
  for (let i = 0; i < 20; i++) { const w = i < 12, a = w ? X0 - 0.95 + wurf(i, 81) * 0.75 : X0 + 0.35 + wurf(i, 81) * 0.9, b = w ? Z0 + 0.6 + wurf(i, 82) * 2 : Z1 - 0.7 + wurf(i, 82) * 0.4; brocken(g, a, boden(a, b) - 0.06, b, 0.24 + wurf(i, 83) * 0.36, i + 400); }
  // Eiszapfen an der Traufe
  for (let i = 0; i < 12; i++) g.cone(0.03, -(0.14 + wurf(i, 85) * 0.36), DACH.u[0] + 0.04, DACH.u[1] + 0.06, Z0 + 0.35 + i * 0.155, 0xcfe6f2, { snow: 0.2 }, 5);
};
/** Der Becher auf dem Hocker neben dem Lehnstuhl */
export const BECHER = [2.86, 0.62, -3.05] as const;
function hocker(g: Geo, x: number, z: number, h: number): void {
  for (let i = 0; i < 3; i++) { const a = i * 2.094; g.beam([x + Math.sin(a) * 0.17, 0.05, z + Math.cos(a) * 0.17], [x + Math.sin(a) * 0.09, h, z + Math.cos(a) * 0.09], 0.022, F.brett, DRY); }
  g.cyl(0.18, 0.18, 0.045, x, h - 0.005, z, F.brettHell, DRY, 12);
}

export const palas: Model<Stand> = {
  name: 'palas',
  area: { x0: -1.4, x1: 6.8, z0: -5.7, z1: -1.9, top: 8.8 },
  base: grund, detail: nah, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [],
};
