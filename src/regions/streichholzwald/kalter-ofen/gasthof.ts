import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, lathe, matchstick, pen, windowAt, type Model, type V3 } from '../kit.ts';

/** Gasthof Zum Kalten Ofen: Blockhaus aus Streichhölzern, daneben der namensgebende Ofen. Er war noch nie an. */
const W = 7.4, D = 5.6, ROW = 0.29, ROWS = 15, H = ROW * ROWS;
const OX = 6.35, OZ = 0.6, F = OZ + 1.72, COLD = 0x9fdcf2, IRON = 0x39424a;
const SIGN: V3 = [-3.05, 3.5, 4.35];

export type GasthofState = { /** Ausschlag des Schildes im Wind, rad */ readonly swing?: number };

/** Eistee mit Halm und Zitrone */
function iceTea(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.cyl(0.085 * k, 0.065 * k, 0.24 * k, x, y, z, 0xc9803a, DRY, 9);
  g.cyl(0.088 * k, 0.085 * k, 0.05 * k, x, y + 0.24 * k, z, 0xd9f0f8, DRY, 9);
  g.beam([x, y + 0.2 * k, z], [x + 0.08 * k, y + 0.44 * k, z], 0.014 * k, WARE.band, DRY);
  g.cyl(0.06 * k, 0.06 * k, 0.02 * k, x - 0.08 * k, y + 0.25 * k, z, 0xf2d648, { rx: Math.PI / 2, snow: 0 }, 9);
}

export const gasthof: Model<GasthofState> = {
  name: 'Gasthof Zum Kalten Ofen',
  area: { x0: -5, x1: 8.6, z0: -3.6, z1: 7.8, top: 11 },
  base: (g) => {
    g.box(W + 0.5, 0.5, D + 0.5, 0, -0.18, 0, C.stein);
    g.box(W, H + 0.1, D, 0, 0.2, 0, 0xa9803f, { snow: 0 });
    // Blockbau: Lage um Lage, Köpfe abwechselnd links und rechts, vorn und hinten
    const tone = [C.span, 0xd6ab66, 0xe8c588];
    for (let i = 0; i < ROWS; i++) {
      const y = 0.32 + (i + 0.5) * ROW, t = i % 2 ? 1 : -1;
      for (const s of [-1, 1]) {
        const o = { snow: 0.05, color: tone[(i * 2 + (s > 0 ? 1 : 0)) % 3]!, fine: 6 };
        matchstick(g, [-t * s * (W / 2 + 0.34), y - ROW / 4, s * (D / 2)], [t * s * (W / 2 + 0.44), y - ROW / 4, s * (D / 2)], ROW * 0.94, o);
        matchstick(g, [s * (W / 2), y + ROW / 4, t * s * (D / 2 + 0.34)], [s * (W / 2), y + ROW / 4, -t * s * (D / 2 + 0.44)], ROW * 0.94, o);
      }
    }
    // Dach
    const y = H + 0.28, RH = 3.5;
    g.roof(W + 0.2, RH - 0.2, D + 0.1, 0, y, 0, 0xc99c56, DRY);
    g.roof(W + 1.5, RH, D + 1.5, 0, y, 0, 0x3e6b80, DRY);
    g.roof(W + 1.3, RH * 0.98, (D + 1.5) * 0.94, 0, y + 0.2, 0, C.schnee);
    for (const s of [-1, 1]) for (const k of [-1, 1]) matchstick(g, [s * (W / 2 + 0.78), y - 0.15, k * (D / 2 + 0.8)], [s * (W / 2 + 0.78), y + RH + 0.36, -k * 0.16], 0.2, { snow: 0.2, fine: 7 });
    // Gauben
    for (const s of [-1, 1]) {
      g.box(1.5, 1.5, 2.2, s * 1.9, y + 0.55, 1.5, C.span, DRY);
      g.roof(2.7, 0.8, 1.95, s * 1.9, y + 2.02, 1.55, 0x3e6b80, { ry: Math.PI / 2, snow: 0 });
      g.roof(2.6, 0.8, 1.8, s * 1.9, y + 2.14, 1.52, C.schnee, { ry: Math.PI / 2 });
    }
    // Der Ofen: Füße, Bauch, Kranz, Rohr mit Knie
    const cold = { snow: 0.35, glow: 0.05 };
    g.box(4.2, 0.35, 3.6, OX, -0.15, OZ, C.stein);
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(0.26, 0.15, 0.6, OX + x * 1.25, 0.18, OZ + z * 1, IRON, DRY, 8);
    g.add(lathe([[0, 0.7], [1.6, 0.7], [1.85, 0.85], [1.72, 1], [1.95, 1.6], [2, 2.3], [1.88, 3.05], [1.66, 3.4], [1.86, 3.55], [1.86, 3.72], [1.5, 3.88], [0.62, 4.1], [0, 4.1]], 20), OX, 0, OZ, 0.98, 1, 0.82, IRON, cold);
    const pipe = new THREE.CatmullRomCurve3([[OX, 4, OZ], [OX, 7.4, OZ], [OX + 0.08, 8.15, OZ + 0.05], [OX + 0.6, 8.6, OZ + 0.3], [OX + 1.3, 8.7, OZ + 0.7]].map(([a, b, c]) => new THREE.Vector3(a, b, c)), false, 'catmullrom', 0.2);
    g.add(new THREE.TubeGeometry(pipe, 18, 0.45, 12).toNonIndexed(), 0, 0, 0, 1, 1, 1, IRON, cold);
    for (const q of [4.9, 6.2, 7.4]) g.cyl(0.53, 0.53, 0.18, OX, q, OZ, 0x55616b, cold, 14);
    // Rohrverschluss: ein Korken, sicherheitshalber
    g.add(lathe([[0, -0.3], [0.4, -0.3], [0.52, 0.42], [0, 0.42]], 12), OX + 1.32, 8.7, OZ + 0.72, 1, 1, 1, 0xc08a52, { ry: 1.05, rx: Math.PI / 2 - 0.1, snow: 0.4 });
    g.box(1.4, 2, 0.14, 0, 0.3, D / 2 + 0.16, 0x3e6b80, DRY);
    g.box(1.06, 1.74, 0.14, 0, 0.3, D / 2 + 0.22, 0x2b4c5e, DRY);
    g.box(2, 0.12, 1, 0, 2.5, D / 2 + 0.55, 0x3e6b80, { rx: 0.2, snow: 0 });
    g.box(1.95, 0.12, 0.95, 0, 2.62, D / 2 + 0.54, C.schnee, { rx: 0.2 });
    g.box(2.46, 0.44, 0.06, 0, 2.56, D / 2 + 1.06, C.brettDunkel, { snow: 0.5 });
    g.box(1.9, 1.6, 0.36, OX, 1.25, F - 0.15, 0x55616b, DRY);
    g.box(1.62, 1.3, 0.05, OX, 1.4, F + 0.04, 0x86cfe6, { snow: 0, glow: 0.85 });
    // Pfosten des Wirtshausschildes
    matchstick(g, [SIGN[0] - 0.95, 0.1, SIGN[2]], [SIGN[0] - 0.95, 3.95, SIGN[2]], 0.2, { snow: 0.1 });
    g.beam([SIGN[0] - 0.95, SIGN[1] + 0.06, SIGN[2]], [SIGN[0] + 0.72, SIGN[1] + 0.06, SIGN[2]], 0.05, C.eisen, DRY);
    g.beam([SIGN[0] - 0.95, SIGN[1] - 0.5, SIGN[2]], [SIGN[0] - 0.4, SIGN[1] + 0.04, SIGN[2]], 0.035, C.eisen, DRY);
    // Terrasse
    g.box(8.6, 0.3, 4.3, -0.4, -0.1, 5.1, C.brett, { snow: 0.45 });
  },
  detail: (g) => {
    const y = H + 0.28;
    // Türfüllung und Lampen
    for (const s of [-1, 1]) for (const q of [0.5, 1.2]) g.box(0.36, 0.55, 0.04, s * 0.26, q, D / 2 + 0.3, 0x3e6b80, DRY);
    g.ball(0.05, 0.4, 1.12, D / 2 + 0.33, C.messing, DRY, 6);
    for (const s of [-1, 1]) {
      g.beam([s * 0.85, 1.9, D / 2 + 0.12], [s * 0.85, 2.42, D / 2 + 0.85], 0.05, C.balken, DRY);
      g.ball(0.11, s * 1, 1.98, D / 2 + 0.36, C.warm, { glow: 2.6, snow: 0 }, 8);
    }
    // Fensterläden und Blumenkästen, bepflanzt mit Eiszapfen
    const shutters = (x: number, h: number, z: number, ry: number) => g.at(x, 0, z, ry, () => {
      for (const s of [-1, 1]) {
        g.box(0.36, 1.08, 0.07, s * 0.68, h - 0.54, 0.04, 0x3e6b80, DRY);
        for (const q of [-0.25, 0.2]) g.box(0.12, 0.12, 0.03, s * 0.68, h + q, 0.08, 0xd9eef6, { snow: 0, rz: Math.PI / 4 });
      }
      for (const q of [-0.6, 0.52]) g.box(1.08, 0.1, 0.2, 0, h + q, 0.02, WARE.mehl, DRY);
      g.box(1.1, 0.2, 0.3, 0, h - 0.82, 0.16, C.brett, { snow: 0.7 });
      for (let i = 0; i < 6; i++) g.cone(0.045, 0.2 + ((i * 5) % 3) * 0.09, -0.42 + i * 0.17, h - 0.63, 0.16, COLD, DRY, 5);
    });
    for (const x of [-2.4, 2.4]) shutters(x, 1.55, D / 2 + 0.15, 0);
    for (const x of [-2.4, 0, 2.4]) shutters(x, 3.55, D / 2 + 0.15, 0);
    for (const q of [1.55, 3.55]) for (const z of [-1.3, 1.3]) shutters(-W / 2 - 0.15, q, z, -Math.PI / 2);
    for (const x of [-2.2, 0, 2.2]) shutters(x, 3.4, -D / 2 - 0.15, Math.PI);
    // Eiszapfen an Traufe und Gauben
    for (let i = 0; i < 31; i++) for (const s of [-1, 1]) g.cone(0.07, -0.3 - ((i * 7) % 5) * 0.17, (i / 30 - 0.5) * (W + 1.3), y + 0.02, s * (D / 2 + 0.7), 0xc4e2f0, DRY, 6);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.box(0.12, 0.12, 0.05, s * 1.9 + (i - 2) * 0.3, y + 0.62, 2.62, WARE.mehl, DRY);

    // Ofen: in der offenen Tür Eisblöcke und Flaschen; Griffe, Zierrat
    g.box(1.63, 0.06, 0.3, OX, 2.05, F + 0.14, 0x55616b, DRY);
    g.box(1.8, 0.09, 0.5, OX, 1.32, F + 0.22, 0x55616b, DRY);
    for (let i = 0; i < 3; i++) g.box(0.4, 0.36, 0.3, OX - 0.5 + i * 0.5, 1.41, F + 0.2, [0xbfe8f6, 0xd6f1fa, 0xa9dcf0][i]!, { ry: 0.15 - i * 0.12, snow: 0, glow: 0.15 });
    for (let i = 0; i < 5; i++) {
      const c = [WARE.glas, 0xc9803a, WARE.salz, 0xc9803a, WARE.glas][i]!;
      g.cyl(0.08, 0.08, 0.28, OX - 0.6 + i * 0.3, 2.11, F + 0.18, c, { snow: 0, glow: 0.15 }, 8);
      g.cyl(0.03, 0.045, 0.14, OX - 0.6 + i * 0.3, 2.39, F + 0.18, c, { snow: 0, glow: 0.15 }, 6);
    }
    g.box(0.1, 1.5, 1.6, OX + 1, 1.3, F + 0.86, IRON, DRY);
    g.box(0.06, 0.9, 1, OX + 0.93, 1.6, F + 0.86, C.messing, DRY);
    g.ball(0.1, OX + 0.9, 2.05, F + 1.5, C.messing, DRY, 7);
    for (let i = 0; i < 5; i++) g.cyl(0.07, 0.07, 0.05, OX - 0.6 + i * 0.3, 0.98, F - 0.02, C.messing, { rx: Math.PI / 2, snow: 0 }, 8);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      g.cone(0.07, -0.25 - ((i * 5) % 4) * 0.14, OX + Math.cos(a) * 1.8, 3.56, OZ + Math.sin(a) * 1.5, 0xc4e2f0, DRY, 6);
    }
    // Topf mit Eisblume auf der Herdplatte, Schal ums Rohr
    g.cyl(0.4, 0.32, 0.4, OX - 0.95, 3.85, OZ + 0.45, WARE.band, { snow: 0 }, 12);
    g.cone(0.3, 0.75, OX - 0.95, 4.2, OZ + 0.45, 0x2f6b4a, { snow: 0.5 }, 8);
    g.ball(0.12, OX - 0.95, 4.98, OZ + 0.45, WARE.salz, DRY, 7);
    for (const [q, c] of [[5.35, WARE.band], [5.55, WARE.mehl], [5.75, WARE.band]] as const) g.cyl(0.6, 0.6, 0.2, OX, q, OZ, c, { snow: 0.1 }, 14);
    for (let i = 0; i < 5; i++) g.box(0.42, 0.3, 0.09, OX - 0.25, 5.35 - (i + 1) * 0.3, OZ + 0.62, i % 2 ? WARE.band : WARE.mehl, DRY);
    // Ein Vogel hat das kalte Rohr als Mietwohnung erkannt.
    g.ball(0.17, OX + 0.1, 8.86, OZ + 0.1, 0x7a5a42, { sz: 1.3, snow: 0 }, 8);
    g.ball(0.12, OX + 0.1, 9.03, OZ + 0.24, 0xc4553a, DRY, 8);
    g.cone(0.03, 0.12, OX + 0.1, 8.97, OZ + 0.4, WARE.holz, { rx: Math.PI / 2, snow: 0 }, 5);

    // Terrasse: Tische mit Eistee, Hocker mit Decken, ein Schneemann bedient
    for (let i = 0; i < 9; i++) g.box(8.62, 0.03, 0.04, -0.4, 0.19, 3.2 + i * 0.46, C.brettDunkel, { snow: 0.2 });
    [[-3.1, 5.6], [-0.5, 5.9], [2.2, 5.8]].forEach(([x, z], n) => g.at(x!, 0.2, z!, n * 0.5, () => {
      g.cyl(0.62, 0.62, 0.08, 0, 0.72, 0, C.span, { snow: 0.2 }, 16);
      matchstick(g, [0, 0.72, 0], [0, 0.06, 0], 0.17, { snow: 0, fine: 7 });
      iceTea(g, 0.2, 0.8, 0.1);
      iceTea(g, -0.22, 0.8, -0.14);
      if (n === 1) for (let i = 0; i < 3; i++) g.ball(0.06, 0.1 - i * 0.09, 0.85 + (i === 1 ? 0.07 : 0), 0.32, [WARE.salz, WARE.mehl, COLD][i]!, DRY, 7);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + 0.4, bx = Math.cos(a) * 1.08, bz = Math.sin(a) * 1.08;
        g.cyl(0.2, 0.27, 0.42, bx, 0, bz, C.brett, DRY, 9);
        const c = [WARE.band, WARE.papier, WARE.glas, WARE.salz][(k + n) % 4]!;
        g.cyl(0.25, 0.27, 0.14, bx, 0.4, bz, c, { snow: 0.1 }, 10);
        g.box(0.3, 0.34, 0.05, bx + Math.cos(a) * 0.27, 0.12, bz + Math.sin(a) * 0.27, c, { ry: -a + Math.PI / 2, snow: 0 });
        g.box(0.31, 0.06, 0.06, bx + Math.cos(a) * 0.27, 0.16, bz + Math.sin(a) * 0.27, WARE.mehl, { ry: -a + Math.PI / 2, snow: 0 });
      }
    }));
    g.at(-1.7, 0.2, 3.7, 0.4, () => {
      g.ball(0.36, 0, 0.3, 0, 0xf2f6fb, {}, 12);
      g.ball(0.25, 0, 0.78, 0, 0xf2f6fb, {}, 11);
      g.ball(0.18, 0, 1.13, 0, 0xf2f6fb, {}, 10);
      g.box(0.34, 0.4, 0.04, 0, 0.3, 0.34, WARE.papier, { snow: 0, rx: -0.12 });
      g.cone(0.035, 0.22, 0, 1.02, 0.26, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 6);
      for (const s of [-1, 1]) {
        g.ball(0.022, s * 0.065, 1.18, 0.165, C.dunkel, DRY, 5);
        g.beam([s * 0.2, 0.84, 0.05], [s * 0.3, 0.8, 0.44], 0.02, C.balken, DRY);
      }
      g.cyl(0.3, 0.3, 0.03, 0.05, 0.8, 0.56, C.stahl, DRY, 14);
      iceTea(g, 0.14, 0.83, 0.6);
      iceTea(g, -0.05, 0.83, 0.5);
      g.cyl(0.17, 0.19, 0.04, 0, 1.25, 0, WARE.band, DRY, 10);
      g.cyl(0.13, 0.14, 0.12, 0, 1.28, 0, WARE.band, { snow: 0.3 }, 10);
    });
    // Deckenregal neben der Tür
    g.box(1.1, 1.3, 0.4, 3.45, 0.2, 3.4, C.brettDunkel, { snow: 0.5 });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) g.box(0.92, 0.1, 0.36, 3.45, 0.32 + i * 0.4 + k * 0.105, 3.45, [WARE.band, WARE.mehl, WARE.papier, WARE.glas, WARE.salz][(i * 2 + k) % 5]!, DRY);
    // Lampions an der Terrasse, elektrisch
    const post: V3[] = [[-4.55, 0, 7.1], [3.75, 0, 7.1]];
    for (const p of post) matchstick(g, p, [p[0], 2.9, p[2]], 0.17, { snow: 0.1 });
    for (let i = 0; i < 12; i++) {
      const at = (t: number): V3 => [-4.55 + t * 8.3, 2.75 - Math.sin(t * Math.PI) * 0.55, 7.1], a = at(i / 12), b = at((i + 1) / 12);
      g.beam(a, b, 0.013, C.dunkel, DRY);
      if (i) g.ball(0.09, a[0], a[1] - 0.1, a[2], i % 2 ? 0x9fdcff : C.warm, { glow: 2.6, snow: 0 }, 7);
    }
  },
  parts: [{
    name: 'schild', at: SIGN,
    draw: (g) => {
      for (const s of [-0.4, 0.4]) g.beam([s, 0, 0], [s, -0.26, 0], 0.018, C.eisen, DRY);
      g.box(1.25, 1.2, 0.09, 0, -1.45, 0, 0x2b4c5e, DRY);
      for (const ry of [0, Math.PI]) g.at(0, -0.85, 0, ry, () => {
        const p = pen(g, { snow: 0, step: 0.012, scale: 0.98 });
        const L = 4.3;
        p.poly([[-0.56, -0.54], [0.56, -0.54], [0.56, 0.54], [-0.56, 0.54]], 0xd9eef6, L);
        p.poly([[-0.3, -0.36], [0.3, -0.36], [0.34, 0], [0.28, 0.2], [-0.28, 0.2], [-0.34, 0]], IRON, L + 1);
        p.poly([[-0.36, 0.18], [0.36, 0.18], [0.36, 0.26], [-0.36, 0.26]], IRON, L + 1.5);
        p.poly([[-0.07, 0.25], [0.07, 0.25], [0.07, 0.46], [-0.07, 0.46]], IRON, L + 1);
        for (const s of [-1, 1]) p.poly([[s * 0.24 - 0.05, -0.46], [s * 0.24 + 0.05, -0.46], [s * 0.24 + 0.05, -0.34], [s * 0.24 - 0.05, -0.34]], IRON, L + 1);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI;
          p.bar([-Math.cos(a) * 0.17, -0.1 - Math.sin(a) * 0.17], [Math.cos(a) * 0.17, -0.1 + Math.sin(a) * 0.17], 0.05, 0xf2fbff, L + 2 + i * 0.2);
        }
        for (let i = 0; i < 4; i++) p.poly([[-0.33 + i * 0.19, 0.18], [-0.24 + i * 0.19, 0.18], [-0.285 + i * 0.19, 0.02 + (i % 2) * 0.06]], 0x7cc4e2, L + 2);
      });
    },
  }],
  pose: ({ swing = 0 }) => ({ schild: { rx: swing } }),
  lamps: [
    { x: 0, y: 2, z: 4, r: 5.5, color: C.warm, power: 0.9 }, { x: -2.5, y: 2.2, z: 6.6, r: 5, color: 0xcfe0ff, power: 0.55 }, { x: 2, y: 2.2, z: 6.6, r: 5, color: C.warm, power: 0.55 },
    { x: OX, y: 2, z: OZ + 3.2, r: 4.5, color: 0x8fd4f2, power: 0.8 },
  ],
  windows: [
    ...[-2.4, 2.4].map((x, i) => windowAt(x, 1.55, D / 2 + 0.19, 0, 0.95, 1.05, i ? KIND.familie : KIND.leser)),
    ...[-2.4, 0, 2.4].map((x, i) => windowAt(x, 3.55, D / 2 + 0.19, 0, 0.95, 1.05, [KIND.pflanze, KIND.bogen, KIND.katze][i]!)),
    ...[1.55, 3.55].flatMap((y) => [-1.3, 1.3].map((z) => windowAt(-W / 2 - 0.19, y, z, -Math.PI / 2, 0.95, 1.05, z < 0 ? KIND.regal : KIND.familie))),
    ...[-2.2, 0, 2.2].map((x) => windowAt(x, 3.4, -D / 2 - 0.19, Math.PI, 0.95, 1.05, KIND.pflanze)),
    ...[-1, 1].map((s) => windowAt(s * 1.9, H + 1.55, 2.63, 0, 0.9, 0.95, s < 0 ? KIND.baum : KIND.bogen)),
  ],
  signs: [{ text: 'Zum Kalten Ofen', w: 2.4, h: 0.38, o: { bg: '#2b4c5e', px: 120 }, at: [0, 2.78, D / 2 + 1.1], ry: 0 }],
  smokes: [],
};
