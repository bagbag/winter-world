import type { Geo } from '../../../view/geo.ts';
import { WARE, type Model } from '../../model.ts';
import { C, DRY, fieldstones, icicles, lampAt, lantern, model, planks, snowPad, stone, turned } from './kit.ts';
import { noise2 } from '../../../core/math.ts';

export type AlmState = {
  /** Winkel des Rührstabs in rad */ readonly ruehren: number;
  /** 0 über dem Feuer, 1 am Kran herausgeschwenkt */ readonly kessel: number;
  /** 0 aus, 1 volle Glut */ readonly feuer: number;
  /** 0 zu, 1 offen */ readonly gatter: number;
  /** Laibe im Regal, 0 bis 12 */ readonly laibe: number;
};
/** 4,6 × 2,7; links Käserei, rechts Stall, vorn aufgeschnitten. Boden bei 0,3. */
const W = 4.6, D = 2.7, F = 0.3, H = 2.35, BACK = -D / 2, FRONT = D / 2, MID = 0.25;
const RISE = 0.95, SPAN = D + 0.75;
const WALL = [0x8a5c38, 0x7a5236, 0x946640, 0x6e4a30];
const HEARTH = { x: -1.05, z: -0.1 };
const top = F + H;
/** Oberkante der Dachfläche, dort steht gern eine Ziege. */
export const almDach = (z: number): number => top + RISE * (1 - Math.abs(z) / (SPAN / 2)) + 0.28;
const SHELF = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((i) => [-2.0 + i * 0.44, F + 0.62 + r * 0.46] as const));

function roof(g: Geo): void {
  const L = Math.hypot(SPAN / 2, RISE), a = Math.atan2(RISE, SPAN / 2);
  for (const s of [-1, 1]) {
    const z = (s * SPAN) / 4, y = top + RISE / 2;
    g.box(W + 0.7, 0.1, L + 0.05, 0, y - 0.05, z, C.schindel, { rx: s * a, snow: 0.1 });
    snowPad(g, W + 0.6, L * 0.93, 0.24, 0, y + 0.05, z - s * 0.02, { rx: s * a, seed: 6 + s, n: 24 });
  }
  snowPad(g, W + 0.5, 0.5, 0.15, 0, top + RISE + 0.08, 0, { n: 12 });
}
function base(g: Geo): void {
  g.box(W + 0.12, 0.9, D + 0.12, 0, -0.6, 0, C.steinDunkel, { snow: 0.3 });
  g.box(W, 0.06, D, 0, F - 0.03, 0, C.holz, DRY);
  // Rück- und Seitenwände; vorn ist die Alm aufgeschnitten
  g.box(W, H, 0.12, 0, F, BACK + 0.06, WALL[0]!, DRY);
  for (const s of [-1, 1]) g.box(0.12, H, D, s * (W / 2 - 0.06), F, 0, WALL[1]!, DRY);
  g.box(0.1, H, D - 0.12, MID, F, 0, WALL[3]!, DRY);
  // Giebel
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.12, 0.24, D * (1 - (i + 0.35) / 4), s * (W / 2 - 0.06), top + i * 0.21, 0, WALL[i % 2]!, DRY);
  // Pfosten und Schwelle vorn
  for (const x of [-W / 2 + 0.09, MID, W / 2 - 0.09]) g.box(0.16, H, 0.16, x, F, FRONT - 0.08, C.holzDunkel, DRY);
  g.box(W + 0.5, 0.2, 0.18, 0, top - 0.12, FRONT - 0.08, C.holzDunkel, DRY);
  roof(g);
  // Kamin über der Feuerstelle
  g.box(0.5, 1.9, 0.5, HEARTH.x, top - 0.1, -0.62, C.stein, { snow: 0.3 });
  g.box(0.64, 0.12, 0.64, HEARTH.x, top + 1.75, -0.62, C.steinDunkel);
  // Rauchfang innen
  g.cyl(0.24, 0.62, 0.85, HEARTH.x, top - 0.8, -0.42, 0xd8c7a6, { snow: 0, glow: 0.12 }, 4);
  // Feuerstelle
  g.cyl(0.52, 0.56, 0.2, HEARTH.x, F, HEARTH.z, C.steinDunkel, DRY, 12);
  // Stroh und Raufe
  g.box(W / 2 - MID - 0.12, 0.07, D - 0.2, (W / 2 + MID) / 2, F + 0.02, 0, C.stroh, { snow: 0, glow: 0.12 });
}

function detail(g: Geo): void {
  g.at(-W / 2 - 0.06, -0.5, FRONT + 0.06, 0, () => fieldstones(g, W + 0.12, 0.8, 11));
  for (const s of [-1, 1]) g.at(s * (W / 2 + 0.06), -0.5, 0, (s * Math.PI) / 2, () => g.at(-D / 2, 0, 0, 0, () => fieldstones(g, D, 0.8, 12 + s)));
  // Blockwand: runde Stämme außen, Bretter innen
  for (let i = 0; i < 12; i++) {
    const y = F + 0.1 + i * 0.196;
    for (const s of [-1, 1]) g.beam([s * (W / 2), y, BACK - 0.14], [s * (W / 2), y, FRONT + 0.1], 0.1, WALL[(i + (s > 0 ? 1 : 0)) % 4]!, { snow: 0.15 });
    g.beam([-W / 2 - 0.14, y - 0.09, BACK], [W / 2 + 0.14, y - 0.09, BACK], 0.1, WALL[(i + 2) % 4]!, { snow: 0.15 });
  }
  planks(g, W - 0.3, H - 0.1, -W / 2 + 0.15, F + 0.03, BACK + 0.13, [0xa8713c, 0x9a6635, 0xb27a43], { size: 0.24, d: 0.03, snow: 0, glow: 0.16 });
  for (let i = 0; i < 9; i++) g.box((W / 2 + MID) - 0.2, 0.02, 0.27, (-W / 2 + MID) / 2, F + 0.03, BACK + 0.28 + i * 0.29, [0xa8743f, 0x98683a][i % 2]!, DRY);
  // Legschindeln: freie Kanten, Latten und Steine gegen den Wind
  const a = Math.atan2(RISE, SPAN / 2);
  for (const s of [-1, 1]) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const l = 0.26 + noise2(i * 1.9, s * 4) * 0.12, c = SPAN / 2 - (l / 2 - 0.05) * Math.cos(a);
      g.box((W + 0.7) / n - 0.015, 0.035, l, ((i + 0.5) / n - 0.5) * (W + 0.7), top + RISE * (1 - c / (SPAN / 2)) + 0.035, s * c, [C.schindel, 0x7d6755, 0x5e4c3e][(i * 5 + (s > 0 ? 1 : 0)) % 3]!, { rx: s * a, snow: 0.25 });
    }
    const z = s * SPAN * 0.33;
    g.beam([-W / 2 - 0.3, almDach(z) + 0.02, z], [W / 2 + 0.3, almDach(z) + 0.02, z], 0.045, C.holzDunkel, { snow: 0.5 });
    for (let i = 0; i < 6; i++) g.ball(0.12 + noise2(i, s * 3 + 4) * 0.05, -2.1 + i * 0.84, almDach(z) + 0.1, z - s * 0.08, [C.stein, C.steinWarm, C.steinDunkel][i % 3]!, { sy: 0.7, sx: 1.25 }, 6);
  }
  icicles(g, [-W / 2 - 0.3, top - 0.06, SPAN / 2], [W / 2 + 0.3, top - 0.06, SPAN / 2], 17, 0.3, 2);
  icicles(g, [-W / 2 - 0.3, top - 0.06, -SPAN / 2], [W / 2 + 0.3, top - 0.06, -SPAN / 2], 14, 0.36, 3);
  g.at(HEARTH.x - 0.25, top + 0.75, -0.36, 0, () => fieldstones(g, 0.5, 1, 21, { size: 0.2, out: 0.03 }));

  /* ------------------------------------------------ Käserei */
  // Käseregal an der Rückwand; die Laibe sind bewegte Teile
  for (let r = 0; r < 3; r++) g.box(1.86, 0.05, 0.42, -1.34, F + 0.57 + r * 0.46, BACK + 0.36, C.holzHell, { snow: 0, glow: 0.12 });
  for (const x of [-2.2, -0.45]) g.box(0.07, 1.8, 0.42, x, F, BACK + 0.36, C.holzDunkel, DRY);
  // Glut, Steinring
  for (let i = 0; i < 11; i++) { const t = (i / 11) * Math.PI * 2; g.ball(0.11, HEARTH.x + Math.cos(t) * 0.48, F + 0.24, HEARTH.z + Math.sin(t) * 0.48, [C.stein, C.steinDunkel, C.steinWarm][i % 3]!, { snow: 0, sy: 0.8 }, 6); }
  for (let i = 0; i < 5; i++) g.beam([HEARTH.x + Math.cos(i * 1.26) * 0.34, F + 0.22, HEARTH.z + Math.sin(i * 1.26) * 0.34], [HEARTH.x - Math.cos(i * 1.26) * 0.1, F + 0.34, HEARTH.z - Math.sin(i * 1.26) * 0.1], 0.05, 0x3c2a20, DRY);
  // Kranpfosten
  g.cyl(0.055, 0.065, H - 0.1, HEARTH.x - 0.86, F, 0.25, C.holzDunkel, DRY, 7);
  // Presse rechts vorn: Bock, Spindel, Laib mit Tuch
  g.at(-0.2, F, 0.55, 0, () => {
    g.box(0.52, 0.42, 0.52, 0, 0, 0, C.holz, DRY);
    for (const s of [-1, 1]) g.box(0.07, 1.05, 0.09, s * 0.22, 0.4, 0, C.holzDunkel, DRY);
    g.box(0.58, 0.1, 0.13, 0, 1.36, 0, C.holzDunkel, DRY);
    g.cyl(0.17, 0.17, 0.2, 0, 0.44, 0, C.leinen, DRY, 12);
    g.cyl(0.2, 0.2, 0.05, 0, 0.64, 0, C.holzHell, DRY, 12);
    g.cyl(0.03, 0.03, 0.85, 0, 0.68, 0, C.eisen, DRY, 6);
    g.beam([-0.22, 1.54, 0], [0.22, 1.54, 0], 0.022, C.eisen, DRY);
    g.beam([0.1, 0.44, 0.17], [0.16, 0.2, 0.28], 0.018, 0xf7f2e6, DRY);
  });
  // Milchkannen, Eimer, Salzsack aus dem Stollen
  for (const [x, z, s] of [[-2.0, 0.95, 1], [-1.72, 1.08, 0.86]] as const) g.at(x, F, z, 0, () => {
    turned(g, [[0.14, 0], [0.15, 0.03], [0.15, 0.3], [0.09, 0.4], [0.09, 0.47], [0.11, 0.49], [0, 0.52]], 0, 0, 0, 0xb9c2c8, DRY, 12);
    g.torus(0.045, 0.012, 0, 0.55, 0, C.eisen, DRY);
    g.torus(0.15, 0.014, 0, 0.29, 0, 0x8d969c, { rx: Math.PI / 2, snow: 0 });
  }, s);
  g.at(-1.36, F, 1.06, 0.3, () => {
    turned(g, [[0.17, 0], [0.2, 0.1], [0.19, 0.26], [0.12, 0.36], [0.05, 0.4]], 0, 0, 0, 0xe9dcc4, DRY, 9);
    turned(g, [[0.05, 0.38], [0.11, 0.46], [0, 0.44]], 0, 0, 0, 0xe9dcc4, DRY, 9);
    g.torus(0.055, 0.016, 0, 0.39, 0, WARE.band, { rx: Math.PI / 2, snow: 0 });
    g.box(0.2, 0.16, 0.015, 0, 0.12, 0.2, WARE.salz, { snow: 0, glow: 0.15 });
    for (let i = 0; i < 6; i++) g.box(0.05, 0.05, 0.05, 0.16 + (i % 3) * 0.07, 0, 0.16 + Math.floor(i / 3) * 0.08, WARE.salz, { snow: 0, glow: 0.2, ry: i });
  });
  // Käseharfe, Kellen und Kuhglocken an der Trennwand
  g.at(MID - 0.07, F + 1.15, -0.5, -Math.PI / 2, () => {
    g.beam([-0.14, 0, 0], [-0.14, 0.6, 0], 0.014, C.eisen, DRY); g.beam([0.14, 0, 0], [0.14, 0.6, 0], 0.014, C.eisen, DRY);
    for (const y of [0, 0.6]) g.beam([-0.14, y, 0], [0.14, y, 0], 0.014, C.eisen, DRY);
    for (let i = 1; i < 6; i++) g.beam([-0.14 + i * 0.047, 0, 0], [-0.14 + i * 0.047, 0.6, 0], 0.005, 0xb9c2c8, DRY);
    for (let i = 0; i < 3; i++) { const x = -0.55 - i * 0.24; g.beam([x, 0.55, 0], [x, 0.12, 0], 0.013, C.holzHell, DRY); g.ball(0.06, x, 0.08, 0.03, C.kupfer, { snow: 0, sz: 0.6 }, 7); }
  });
  lantern(g, -0.75, top - 0.16, 0.95, 0.9);

  /* --------------------------------------------------- Stall */
  const sx = (W / 2 + MID) / 2;
  for (let i = 0; i < 44; i++) {
    const x = MID + 0.2 + noise2(i * 3.7, 1) * (W / 2 - MID - 0.45), z = BACK + 0.25 + noise2(i * 2.9, 8) * (D - 0.4);
    g.beam([x - 0.1, F + 0.1, z], [x + Math.cos(i) * 0.14, F + 0.12 + (i % 3) * 0.02, z + Math.sin(i) * 0.14], 0.012, i % 2 ? 0xe4c476 : 0xc9a24a, DRY);
  }
  g.at(sx, F, BACK + 0.32, 0, () => {
    g.ball(0.3, 0, 0.98, 0, C.heu, { sx: 2.4, sy: 0.75, sz: 0.65, snow: 0 }, 8);
    for (let i = 0; i < 30; i++) { const x = (noise2(i * 5.1, 3) - 0.5) * 1.4; g.beam([x, 0.85 + noise2(i, 6) * 0.3, 0.05], [x + (noise2(i, 9) - 0.5) * 0.3, 0.78 + noise2(i, 5) * 0.5, 0.26], 0.01, i % 2 ? 0xcdb765 : 0x93853c, DRY); }
    for (let i = 0; i < 9; i++) g.beam([-0.76 + i * 0.19, 0.6, 0], [-0.76 + i * 0.19, 1.25, 0.3], 0.018, C.holzHell, DRY);
    for (const [y, z] of [[0.6, 0], [1.25, 0.3]] as const) g.beam([-0.82, y, z], [0.82, y, z], 0.03, C.holzDunkel, DRY);
    // Trog
    g.box(1.6, 0.22, 0.05, 0, 0.12, 0.36, C.holzHell, DRY); g.box(1.6, 0.06, 0.34, 0, 0.1, 0.2, C.holz, DRY);
  });
  // Melkschemel und Eimer
  g.at(1.95, F + 0.06, 0.55, 0.4, () => {
    g.cyl(0.15, 0.15, 0.05, 0, 0.24, 0, C.holzHell, DRY, 10);
    for (let i = 0; i < 3; i++) g.beam([Math.cos(i * 2.1) * 0.08, 0.25, Math.sin(i * 2.1) * 0.08], [Math.cos(i * 2.1) * 0.15, 0, Math.sin(i * 2.1) * 0.15], 0.02, C.holzDunkel, DRY);
    turned(g, [[0.1, 0], [0.13, 0.22], [0.115, 0.22], [0.115, 0.19], [0, 0.19]], -0.32, 0, 0.1, 0xb9c2c8, DRY, 10);
  });
  // Glocken der Herde am Balken, größte zuerst
  for (let i = 0; i < 4; i++) { const x = 0.72 + i * 0.36, s = 1.1 - i * 0.16; g.beam([x, top - 0.12, FRONT - 0.2], [x, top - 0.3, FRONT - 0.2], 0.03, WARE.band, DRY); turned(g, [[0.12 * s, -0.24 * s], [0.09 * s, -0.08 * s], [0, 0]], x, top - 0.28, FRONT - 0.2, C.messing, DRY, 9); }
  lantern(g, 1.35, top - 0.16, 0.45, 0.9);

  /* --------------------------------------------------- außen */
  // Feste Hälfte des Gatters
  for (const y of [0.18, 0.44, 0.7]) g.box(0.95, 0.09, 0.035, MID + 0.52, F + y, FRONT - 0.08, C.holzHell, { snow: 0.3 });
  g.box(0.08, 0.78, 0.08, MID + 1.02, F, FRONT - 0.08, C.holzDunkel, DRY);
  // Heuklappe im Giebel
  g.at(W / 2 + 0.1, top + 0.02, 0, Math.PI / 2, () => {
    g.box(0.7, 0.55, 0.03, 0, 0, 0, 0x2a1d14, DRY);
    g.ball(0.26, 0, 0.12, 0.02, C.heu, { sx: 1.15, sy: 0.7, sz: 0.7, snow: 0 }, 7);
    for (let i = 0; i < 10; i++) g.beam([-0.25 + i * 0.055, 0.1, 0.1], [-0.3 + i * 0.065, -0.16 - (i % 3) * 0.07, 0.2], 0.012, 0xcdb765, DRY);
  });
  for (const x of [-1.5, -0.3]) g.beam([x, top + 0.3, SPAN / 2 - 0.1], [x, top + 0.12, SPAN / 2 + 0.12], 0.02, C.eisen, DRY);
  // Tafel auf der Staffelei
  g.box(0.84, 0.5, 0.04, -W / 2 + 0.5, 0.05, FRONT + 0.33, C.holzDunkel, { snow: 0.5 });
  for (const s of [-1, 1]) g.beam([-W / 2 + 0.5 + s * 0.36, -0.05, FRONT + 0.26], [-W / 2 + 0.5 + s * 0.3, 0.64, FRONT + 0.31], 0.022, C.holzHell, DRY);
  stone(g, 0.9, 0.24, 0.26, -0.75, -0.06, FRONT + 0.06, C.steinWarm);
  stone(g, 0.9, 0.24, 0.26, 1.3, -0.06, FRONT + 0.06, C.stein);
}

export const alm: Model<AlmState> = model<AlmState>({
  name: 'alm',
  area: { x0: -2.7, x1: 2.75, z0: -1.8, z1: 1.88, top: 4.6 },
  base, detail,
  parts: [
    {
      name: 'kran', at: [HEARTH.x - 0.86, F, 0.25],
      draw: (g) => {
        const dx = 0.86, dz = HEARTH.z - 0.25;
        g.beam([0, 1.78, 0], [dx, 1.78, dz], 0.045, C.holzDunkel, DRY);
        g.beam([0, 1.3, 0], [dx * 0.55, 1.76, dz * 0.55], 0.03, C.holzDunkel, DRY);
        g.beam([dx, 1.76, dz], [dx, 1.12, dz], 0.014, C.eisen, DRY);
        // Kupferkessel mit Milch
        turned(g, [[0, 0.42], [0.24, 0.47], [0.38, 0.62], [0.41, 0.84], [0.44, 0.9], [0.4, 0.9], [0.385, 0.84]], dx, 0, dz, C.kupfer, { snow: 0, glow: 0.18 }, 18);
        g.cyl(0.385, 0.385, 0.02, dx, 0.82, dz, 0xfbf4df, { snow: 0, glow: 0.25 }, 18);
        const p = Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * Math.PI; return [dx + Math.cos(t) * 0.42, 0.88 + Math.sin(t) * 0.3, dz]; });
        for (let i = 1; i < 7; i++) g.beam(p[i - 1]!, p[i]!, 0.016, C.eisen, DRY);
      },
    },
    { name: 'rührstab', at: [HEARTH.x, F + 0.84, HEARTH.z], draw: (g) => { g.beam([0.16, -0.12, 0], [0.34, 0.72, 0.05], 0.018, C.holzHell, DRY); g.torus(0.09, 0.014, 0.17, -0.06, 0, C.holzHell, DRY); } },
    { name: 'feuer', at: [HEARTH.x, F + 0.2, HEARTH.z], draw: (g) => { for (let i = 0; i < 6; i++) { const t = i * 1.05, r = i ? 0.17 : 0; g.cone(0.1 - (i % 2) * 0.02, 0.3 - (i % 3) * 0.05, Math.cos(t) * r, 0, Math.sin(t) * r, i % 2 ? 0xffb63c : C.glut, { glow: -3, snow: 0 }, 6); } } },
    {
      name: 'gatter', at: [W / 2 - 0.18, F, FRONT - 0.08],
      draw: (g) => { for (const y of [0.18, 0.44, 0.7]) g.box(0.84, 0.09, 0.035, -0.42, y, 0, C.holzHell, { snow: 0.3 }); for (const x of [-0.06, -0.78]) g.box(0.07, 0.72, 0.05, x, 0.1, -0.03, C.holzDunkel, DRY); g.beam([-0.06, 0.2, 0.03], [-0.78, 0.74, 0.03], 0.03, C.holzDunkel, DRY); },
    },
    ...SHELF.map(([x, y], i) => ({ name: `laib${i}`, at: [x, y, BACK + 0.38] as const, draw: (g: Geo) => { g.cyl(0.18, 0.18, 0.13, 0, 0, 0, [C.kaese, 0xd9922e, 0xf0bb52][i % 3]!, { snow: 0, glow: 0.14 }, 12); g.cyl(0.13, 0.13, 0.01, 0, 0.13, 0, 0xf6cf74, { snow: 0, glow: 0.14 }, 10); } })),
  ],
  pose: (s) => ({
    kran: { ry: -0.85 * s.kessel },
    rührstab: { ry: s.ruehren, show: s.kessel < 0.05 },
    feuer: { sx: 0.6 + 0.4 * s.feuer, sy: Math.max(0.01, s.feuer), sz: 0.6 + 0.4 * s.feuer, show: s.feuer > 0.02 },
    gatter: { ry: -1.45 * s.gatter },
    ...Object.fromEntries(SHELF.map((_, i) => [`laib${i}`, { show: i < s.laibe }])),
  }),
  lamps: [lampAt(HEARTH.x, 0.7, 0.3, 3.4, 0.95, 0xff9a4a), lampAt(1.3, 2, 0.3, 3, 0.8), lampAt(0, 1.8, 2.3, 4.2, 0.6)],
  signs: [
    { text: 'Alois’ Alm', w: 1.7, h: 0.36, at: [-0.9, top - 0.02, SPAN / 2 + 0.14], ry: 0, o: { bg: '#4a2f20', fg: '#f5dfa8', px: 170, lamp: 2.2 } },
    { text: 'Heute: Käse.\nMorgen: Käse.', w: 0.78, h: 0.44, at: [-W / 2 + 0.5, 0.3, FRONT + 0.36], ry: 0, o: { bg: '#26302b', fg: '#f3ead2', px: 230, lamp: 1.8 } },
  ],
  smokes: [[HEARTH.x, top + 1.95, -0.62]],
});
