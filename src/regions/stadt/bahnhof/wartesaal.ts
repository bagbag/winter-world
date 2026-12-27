import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, FLOOR, arc, bench, disc, flat, globe, lathe, patch, rect, suitcase, type P2 } from './kit.ts';

/** Wartesaal mit Kachelofen, lokal zum Empfangsgebäude: x −8,2 bis −3,4, z −1,46 bis 1,61 */
const F = FLOOR, WALL = -1.44;
const TILE = 0x2f7a62, TILES = [0x2f7a62, 0x37866c, 0x28705a, 0x3f9074] as const;

function stove(g: Geo): void {
  g.at(-7.5, F, -0.86, 0, () => {
    g.box(1.25, 0.14, 1.0, 0, 0, 0, C.sockel);
    g.box(1.12, 0.86, 0.9, 0, 0.14, 0, TILE);
    g.box(1.2, 0.09, 0.98, 0, 1.0, 0, 0x24604d);
    g.box(0.86, 0.92, 0.7, 0, 1.09, -0.06, TILE);
    g.box(0.98, 0.1, 0.82, 0, 2.0, -0.06, 0x24604d);
    g.box(0.7, 0.12, 0.56, 0, 2.1, -0.06, TILE);
    // Kacheln mit kleinem Buckel, vorn und rechts
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      if (r === 0 && (i === 1 || i === 2)) continue;
      g.box(0.24, 0.37, 0.03, -0.405 + i * 0.27, 0.19 + r * 0.41, 0.455, TILES[(i + r * 3) % 4]!);
      g.cyl(0.05, 0.075, 0.03, -0.405 + i * 0.27, 0.36 + r * 0.41, 0.48, TILES[(i + r + 2) % 4]!, { rx: Math.PI / 2 }, 8);
    }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) {
      g.box(0.25, 0.27, 0.03, -0.27 + i * 0.27, 1.12 + r * 0.29, 0.295, TILES[(i * 2 + r) % 4]!);
      g.cyl(0.04, 0.06, 0.03, -0.27 + i * 0.27, 1.24 + r * 0.29, 0.32, TILES[(i + r * 2 + 1) % 4]!, { rx: Math.PI / 2 }, 8);
    }
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) g.box(0.03, 0.37, 0.25, 0.565, 0.19 + r * 0.41, -0.28 + i * 0.28, TILES[(i + r) % 4]!);
    // Feuertür: Das Holzfeuer brennt auch ohne Strom.
    g.box(0.52, 0.4, 0.05, 0, 0.18, 0.46, C.dunkel);
    g.box(0.4, 0.28, 0.03, 0, 0.24, 0.48, C.feuer, { glow: -2.6 });
    for (let i = 0; i < 4; i++) g.cone(0.05, 0.16 + (i % 2) * 0.06, -0.13 + i * 0.09, 0.25, 0.5, 0xffd05a, { glow: -3 }, 5);
    for (let i = 0; i < 5; i++) g.box(0.018, 0.3, 0.02, -0.16 + i * 0.08, 0.23, 0.53, C.eisenDunkel);
    g.box(0.48, 0.03, 0.04, 0, 0.53, 0.52, C.messing);
    // Wasserkessel, zum Trocknen gehängte Fäustlinge
    lathe(g, [[0, 0], [0.14, 0], [0.16, 0.07], [0.12, 0.15], [0.03, 0.18], [0, 0.18]], 0.32, 1.09, 0.33, C.kessel, 12);
    g.torus(0.1, 0.012, 0.32, 1.25, 0.33, C.messing);
    g.beam([0.2, 1.2, 0.36], [0.1, 1.26, 0.42], 0.022, C.kessel);
    g.beam([-0.47, 1.82, 0.36], [0.47, 1.82, 0.36], 0.012, C.messing);
    for (let i = 0; i < 5; i++) {
      const c = [0xc8302a, 0xc8302a, 0x3f78b8, 0xf0b93a, 0x3f78b8][i]!;
      g.ball(0.055, -0.36 + i * 0.17, 1.7, 0.37, c, { sy: 1.4, sz: 0.6 }, 7);
      g.box(0.07, 0.04, 0.05, -0.36 + i * 0.17, 1.77, 0.37, C.papier);
    }
    // Ofenrohr zum Schornstein
    g.cyl(0.11, 0.11, 1.0, 0, 2.2, 0.0, 0x3b3f44, {}, 12);
    g.cyl(0.14, 0.14, 0.05, 0, 2.55, 0.0, 0x55595e, {}, 12);
    // Ofenbank
    g.box(0.36, 0.05, 0.96, 0.78, 0.25, 0, C.holzHell);
    for (const s of [-0.38, 0.38]) g.box(0.28, 0.25, 0.06, 0.78, 0, s, C.holz);
    g.box(0.32, 0.07, 0.36, 0.78, 0.3, 0.2, 0xb23a34);
    g.box(0.33, 0.03, 0.06, 0.78, 0.35, 0.2, C.papier);
    // Holzkorb, Schürhaken
    g.cyl(0.2, 0.16, 0.24, -0.42, 0, 0.82, 0xa8793f, {}, 12);
    for (let i = 0; i < 5; i++) g.cyl(0.05, 0.05, 0.36, -0.5 + (i % 3) * 0.085, 0.12 + (i % 2) * 0.05, 0.76 + (i % 2) * 0.11, i % 2 ? 0xc79a5c : 0x8a5a34, { rz: 0.3 - i * 0.12, rx: 0.15 }, 7);
    g.beam([0.52, 0, 0.62], [0.58, 0.8, 0.5], 0.014, C.eisenDunkel);
    g.box(0.22, 0.02, 0.14, 0.44, 0, 0.7, C.stahl, { ry: 0.3 });
  });
}

/** Reiseplakate der Gegenden: Leuchtturm, Bommelschaf, Streichholz. Bilder statt Wörter. */
function poster(g: Geo, x: number, z: number, ry: number, kind: number): void {
  g.at(x, F + 1.12, z, ry, () => {
    const q = { glow: -0.2 }, p = (s: readonly P2[], l: number, c: number) => flat(g, s, 0.034 + l * 0.004, c, q);
    g.box(0.72, 0.96, 0.03, 0, 0, 0.012, C.holzDunkel);
    p(rect(-0.31, 0.05, 0.31, 0.91), 0, [0x8fc3dd, 0xf2d59a, 0xe9b28a][kind]!);
    if (kind === 0) {
      p(rect(-0.31, 0.05, 0.31, 0.3), 1, 0x2f6b9a);
      p([[-0.1, 0.22], [0.1, 0.22], [0.065, 0.66], [-0.065, 0.66]], 2, 0xf6f0e2);
      p([[-0.093, 0.3], [0.093, 0.3], [0.085, 0.4], [-0.085, 0.4]], 3, 0xc8302a);
      p([[-0.078, 0.5], [0.078, 0.5], [0.071, 0.58], [-0.071, 0.58]], 3, 0xc8302a);
      p([[-0.09, 0.66], [0.09, 0.66], [0, 0.8]], 3, 0x35506b);
      p([[0.05, 0.7], [0.31, 0.86], [0.31, 0.64]], 1, 0xffe9a0);
    } else if (kind === 1) {
      p([[-0.31, 0.05], [0.31, 0.05], [0.31, 0.3], [0.05, 0.4], [-0.31, 0.28]], 1, 0x7fa364);
      for (const [a, b, r] of [[-0.05, 0.42, 0.15], [0.08, 0.45, 0.13], [0.0, 0.52, 0.12]] as const) p(disc(r, a, b, 12), 2, 0xf6f0e2);
      p(disc(0.065, 0.2, 0.52, 10), 3, 0x3a3230);
      for (const a of [-0.1, 0.06]) p(rect(a, 0.17, a + 0.035, 0.32), 3, 0x3a3230);
      p(disc(0.07, -0.18, 0.76, 12), 1, 0xf0763a);
    } else {
      for (let i = 0; i < 4; i++) {
        const a = -0.22 + i * 0.145, t = 0.55 + (i % 2) * 0.12;
        p(rect(a - 0.025, 0.12, a + 0.025, t), 2, 0xe9c98c);
        p(arc(0.05, a, t, 0, TAU, 10), 3, 0xc4261c);
      }
      p([[-0.31, 0.05], [0.31, 0.05], [0.31, 0.16], [-0.31, 0.14]], 4, 0xf4f2ee);
    }
  });
}

export function waiting(g: Geo): void {
  const x0 = -8.18, x1 = -3.38;
  // Dielen
  for (let i = 0; i < 9; i++) patch(g, x1 - x0, 0.018, (x0 + x1) / 2, F + 0.006, -1.2 + i * 0.34, 0x6e4526);
  // Leisten auf der Verkleidung
  g.box(x1 - x0, 0.05, 0.07, (x0 + x1) / 2, F + 0.55, WALL + 0.02, C.holzHell);
  for (let i = 0; i < 14; i++) g.box(0.03, 0.5, 0.02, x0 + 1.4 + i * 0.26, F + 0.03, WALL + 0.055, 0x416656);
  stove(g);
  // Zwei neben dem Nordfenster, eines neben dem Durchgang zur Halle
  poster(g, -6.08, WALL, 0, 0);
  poster(g, -3.98, WALL, 0, 1);
  poster(g, x1, 1.06, -Math.PI / 2, 2);
  bench(g, 1.5, -5.7, F, -1.12, 0, C.holz);
  bench(g, 0.9, -4.3, F, -1.12, 0, C.holz);
  bench(g, 1.6, -7.0, F, 1.32, Math.PI, C.holz);
  bench(g, 1.3, -4.6, F, 1.32, Math.PI, C.holz);
  g.box(0.36, 0.08, 0.3, -5.25, F + 0.28, -1.08, 0x3f78b8, { ry: 0.1 });
  // Spieltisch: eine Partie, die seit drei Zügen unterbrochen ist
  g.at(-5.75, F, 0.22, 0.12, () => {
    g.cyl(0.46, 0.46, 0.05, 0, 0.5, 0, C.holzHell, {}, 18);
    g.cyl(0.05, 0.07, 0.5, 0, 0, 0, C.holzDunkel, {}, 8);
    g.cyl(0.08, 0.26, 0.06, 0, 0, 0, C.holzDunkel, {}, 10);
    g.box(0.42, 0.02, 0.42, 0, 0.55, 0, C.holzDunkel);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) g.box(0.06, 0.008, 0.06, -0.15 + i * 0.06, 0.568, -0.15 + k * 0.06, C.papier);
    for (const [a, b, c] of [[-2, 1, 0], [-1, -2, 0], [0, 2, 0], [1, 0, 1], [2, -1, 1], [0, -1, 1], [2, 2, 1]] as const) {
      g.cyl(0.012, 0.024, 0.06, a * 0.06 + 0.03, 0.57, b * 0.06 + 0.03, c ? 0x3a2418 : 0xf0dcb0, {}, 7);
      g.ball(0.017, a * 0.06 + 0.03, 0.64, b * 0.06 + 0.03, c ? 0x3a2418 : 0xf0dcb0, {}, 6);
    }
    for (const [a, b, c] of [[-0.33, 0.12, 0xc8302a], [0.33, -0.1, 0x3f78b8]] as const) {
      g.cyl(0.045, 0.04, 0.085, a, 0.55, b, c, {}, 9);
      g.cyl(0.037, 0.037, 0.01, a, 0.63, b, 0x4a2a1c, {}, 9);
      g.torus(0.026, 0.008, a + 0.055, 0.59, b, c);
    }
    for (const s of [-1, 1]) {
      g.cyl(0.19, 0.17, 0.05, s * 0.72, 0.26, 0.04, C.holz, {}, 12);
      for (let i = 0; i < 3; i++) g.beam([s * 0.72, 0.27, 0.04], [s * 0.72 + Math.cos(i * 2.1) * 0.15, 0, 0.04 + Math.sin(i * 2.1) * 0.15], 0.018, C.holzDunkel);
    }
  });
  // Garderobe neben dem Durchgang: Mäntel, ein Schal in Reihen gestrickt
  g.box(0.05, 0.09, 1.0, -8.12, F + 1.62, 1.15, C.holzDunkel);
  for (let i = 0; i < 3; i++) {
    const z = 0.95 + i * 0.24, c = [0x6b4a6e, 0x3f6a4d, 0xc8302a][i]!;
    g.ball(0.022, -8.07, F + 1.64, z, C.messing, {}, 6);
    if (i < 2) g.cyl(0.05, 0.13, 0.72, -8.05, F + 0.88, z, c, { sx: 0.7 }, 9);
    else for (let k = 0; k < 6; k++) g.box(0.03, 0.115, 0.13, -8.06, F + 1.5 - k * 0.115, z, k % 2 ? C.papier : c);
  }
  // Zimmerpalme. Sie wartet am längsten.
  g.at(-3.72, F, 1.22, 0, () => {
    lathe(g, [[0, 0], [0.13, 0], [0.19, 0.24], [0.2, 0.28], [0.15, 0.28], [0, 0.26]], 0, 0, 0, 0xa24a2c, 12);
    g.cyl(0.03, 0.05, 0.7, 0, 0.26, 0, 0x8a6a44, {}, 7);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, l = 0.36 + (i % 3) * 0.05, y = 0.96 + (i % 2) * 0.1;
      const p = [[0, 0.93, 0], [Math.cos(a) * l * 0.5, y + 0.1, Math.sin(a) * l * 0.5], [Math.cos(a) * l * 0.85, y, Math.sin(a) * l * 0.85], [Math.cos(a) * l, y - 0.16, Math.sin(a) * l]];
      for (let k = 1; k < 4; k++) g.beam(p[k - 1]!, p[k]!, 0.026 - k * 0.004, i % 2 ? 0x3f8a55 : 0x4f9a5c);
    }
  });
  // Teetisch mit Samowar am Durchgang zur Halle
  g.at(-3.68, F, -1.12, 0, () => {
    g.box(0.5, 0.05, 0.46, 0, 0.52, 0, C.holzHell);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.04, 0.52, 0.04, a * 0.2, 0, b * 0.18, C.holzDunkel);
    lathe(g, [[0, 0], [0.1, 0], [0.06, 0.05], [0.13, 0.12], [0.14, 0.24], [0.08, 0.32], [0.05, 0.35], [0, 0.35]], 0, 0.57, -0.02, C.messing, 14);
    g.beam([0, 0.66, 0.1], [0, 0.65, 0.18], 0.014, C.messing);
    for (const [a, b] of [[-0.16, 0.1], [-0.17, -0.02], [0.17, 0.08]] as const) g.cyl(0.032, 0.026, 0.06, a, 0.57, b, C.papier, {}, 8);
  });
  // Adventskranz und Lampen am offenen Dachstuhl
  g.torus(0.36, 0.06, -5.75, 2.5, 0.2, C.tanne, { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + 0.4, x = -5.75 + Math.cos(a) * 0.36, z = 0.2 + Math.sin(a) * 0.36;
    g.cyl(0.035, 0.035, 0.14, x, 2.54, z, 0xc8302a, {}, 8);
    g.cone(0.018, 0.06, x, 2.68, z, 0xffd05a, { glow: -3 }, 5);
    g.beam([x, 2.55, z], [-5.75, 3.1, 0.2], 0.007, 0xc8302a);
    g.ball(0.03, -5.75 + Math.cos(a + 0.7) * 0.4, 2.48, 0.2 + Math.sin(a + 0.7) * 0.4, 0xd9a441, {}, 6);
  }
  for (const x of [-7.3, -4.3]) globe(g, x, 2.45, 0.35, 3.05, 0.14);
  // Reisegepäck, ein Schirm trocknet vor sich hin
  suitcase(g, 0.46, 0.36, 0.18, -6.62, F, -1.16, 3, 0.1);
  suitcase(g, 0.42, 0.32, 0.17, -5.6, F, 1.26, 5, -0.15);
  suitcase(g, 0.34, 0.26, 0.15, -5.62, F + 0.32, 1.26, 4, 0.2, true);
  g.cone(0.42, 0.2, -7.75, F + 0.2, 0.95, 0x3f78b8, { rx: 0.45, rz: 0.2 }, 10);
  g.beam([-7.76, F + 0.38, 1.04], [-7.62, F, 0.7], 0.012, C.dunkel);
}
