import * as THREE from 'three';
import { brush, starGeo } from '../buildings.ts';
import type { Geo, Opt } from '../geo.ts';
import { bun, candle, cone, gingerheart, mug, teddy } from '../props.ts';
import { loft } from './cloth.ts';

/**
 * Woran eine Sache hängt. „rechts“: Ursprung ist die Hand, aufrecht. „brust“, „kopf“, „fuß“: gebaut in Ruhelage der Figur.
 * „boden“: Ursprung zwischen den Füßen.
 */
export type Anchor = 'rechts' | 'brust' | 'kopf' | 'boden' | 'fuß';
export type Item = { readonly on: Anchor; readonly make: (g: Geo) => void; /** Leuchtet und bleibt deshalb auch aus der Ferne */ readonly far?: boolean };
const WOOD = 0xb58a5a, DARK = 0x6b4a30, GOLD = 0xe2b64c, IRON = 0x9aa2ab, PAPER = 0xf7f3ea;
const HALF = Math.PI / 2;
const R = (make: Item['make'], far = false): Item => ({ on: 'rechts', make, far }), C = (make: Item['make']): Item => ({ on: 'brust', make }), K = (make: Item['make']): Item => ({ on: 'kopf', make });
/** Ein roter Eimer, der am Henkel im Ursprung hängt */
export const eimer = (g: Geo, o: Opt = {}): void => {
  g.add(loft([[-0.27, 0], [-0.268, 0.072], [-0.08, 0.1], [-0.078, 0.108], [-0.068, 0.108], [-0.067, 0.094], [-0.1, 0.09], [-0.1, 0]], 12), 0, 0, 0, 1, 1, 1, 0xc8352b, o);
  g.torus(0.1, 0.006, 0, -0.08, 0, IRON, { ...o, ry: HALF, sy: 0.85 });
};
/** Blechtrichter nach vorn */
const bell = (g: Geo, x: number, y: number, z: number, r: number, l: number, c = GOLD, rx = HALF) => g.add(loft([[0, r * 0.16], [l * 0.55, r * 0.3], [l * 0.85, r * 0.62], [l, r], [l * 0.99, r * 0.86], [l * 0.7, r * 0.2]], 12), x, y, z, 1, 1, 1, c, { rx });
const book = (g: Geo, y: number, z: number, cover: number, w = 0.17, h = 0.23) => {
  for (const s of [-1, 1]) {
    g.box(w, 0.012, h, s * w * 0.48, y - 0.012, z, cover, { rx: 0.75, rz: s * 0.16 });
    g.box(w * 0.93, 0.016, h * 0.92, s * w * 0.48, y, z, PAPER, { rx: 0.75, rz: s * 0.16 });
  }
};

/** Leib der Laterne: Papier, Deckel, Boden und Sterne, um die Höhe 0,075 herum. `z`: Abstand von der Hand */
export const lampion = (g: Geo, z: number): void => {
  g.add(loft([[-0.105, 0.045], [-0.07, 0.1], [0, 0.128], [0.07, 0.1], [0.105, 0.045]], 12), 0, 0.075, z, 1, 1, 1, 0xffa53c, { glow: -2.5 });
  for (const y of [-0.045, 0.168]) g.cyl(0.05, 0.05, 0.022, 0, y, z, 0x3a2a1c, {}, 9);
  for (let i = 0; i < 6; i++) g.add(starGeo(), Math.sin(i * 1.047) * 0.128, 0.075, z + Math.cos(i * 1.047) * 0.128, 0.026, 0.026, 0.026, 0xfff0b0, { ry: i * 1.047, glow: -3.2 });
};
export const ITEMS: Readonly<Record<string, Item>> = {
  laterne: R((g) => {
    g.beam([0, -0.04, -0.05], [0, 0.27, 0.36], 0.0125, DARK);
    g.beam([0, 0.27, 0.36], [0, 0.19, 0.362], 0.004, 0x3a2a1c);
    lampion(g, 0.362);
  }, true),
  becher: R((g) => g.at(0, -0.055, 0.035, -HALF, () => mug(g))),
  glas: R((g) => {
    g.cyl(0.04, 0.032, 0.13, 0, -0.06, 0.04, 0xc98a3c, {}, 10);
    g.cyl(0.044, 0.041, 0.035, 0, 0.065, 0.04, 0xdcecf2, {}, 10);
    g.box(0.032, 0.03, 0.03, 0.008, 0.085, 0.045, 0xf2f8fc, { ry: 0.5 });
    g.beam([0.01, 0.06, 0.035], [0.035, 0.17, 0.02], 0.006, 0xc8352b);
  }),
  decke: C((g) => {
    for (let i = 0; i < 3; i++) g.box(0.34 - i * 0.012, 0.045, 0.2, 0, 0.5 + i * 0.047, 0.3, [0x9a3b32, 0xe9dcc0, 0x3f6b57][i]!);
  }),
  hörer: K((g) => {
    g.beam([0.2, 0.83, 0.1], [0.215, 1.0, 0.03], 0.018, 0x2b2a2e);
    for (const [y, z] of [[0.83, 0.115], [1.0, 0.03]] as const) g.ball(0.036, 0.2, y, z, 0x2b2a2e, {}, 9);
  }),
  mandeln: R((g) => g.at(0, -0.08, 0.03, 0, () => cone(g))),
  kerze: R((g) => g.at(0, -0.05, 0.01, 0, () => {
    g.cyl(0.075, 0.04, 0.024, 0, -0.004, 0, 0xc9a25a, {}, 10);
    candle(0xe6d3a0, 0.17)(g);
  }), true),
  bratwurst: R((g) => g.at(0.02, -0.01, 0.035, 0, () => bun(g))),
  teddy: C((g) => g.at(-0.01, 0.57, 0.275, 0, () => teddy(g))),
  lebkuchen: R((g) => g.at(0.01, 0.0, 0.05, 0, () => gingerheart(g))),
  brot: R((g) => {
    for (const [y, c] of [[-0.012, 0xb9814a], [0.006, 0xf2dc8a], [0.018, 0xb9814a]] as const) g.box(0.12, 0.014, 0.085, 0.01, y, 0.05, c);
  }),
  löffel: R((g) => {
    g.beam([0, -0.01, -0.03], [0, 0.015, 0.1], 0.0065, IRON);
    g.ball(0.024, 0, 0.012, 0.115, IRON, { sy: 0.45, sz: 1.3 }, 8);
  }),
  stern: R((g) => {
    g.beam([0, -0.05, 0], [0, 0.42, 0.06], 0.0115, DARK);
    g.add(starGeo(), 0, 0.5, 0.07, 0.17, 0.17, 0.17, 0xffd27a, { glow: -1.4 });
    for (const s of [-1, 1]) g.beam([s * 0.02, 0.4, 0.06], [s * 0.05, 0.22, 0.05], 0.007, 0xc8352b);
  }, true),
  baum: C((g) => {
    // Quer unter dem Arm, Spitze nach vorn oben, im Netz
    for (let k = 0; k < 5; k++) {
      const r = 0.3 - k * 0.048;
      g.add(brush(12, 0.22, k % 2 ? 0x1f4d30 : 0x2a5f3c, 0.35), 0.02 + k * 0.05, 0.5 + k * 0.155, 0.34 + k * 0.02, r, 0.36, r, 0xffffff, { rz: -0.35, ry: k * 0.9 });
    }
    g.beam([-0.09, 0.22, 0.33], [0.02, 0.55, 0.34], 0.032, 0x5a3d28);
    for (const y of [0.55, 0.78]) g.torus(0.2 - (y - 0.55) * 0.35, 0.008, 0.03 + (y - 0.55) * 0.3, y, 0.345, 0xe9dcc3, { rx: HALF, rz: -0.35 });
  }),
  // Brief und Klemmbrett zeigen dem Leser das Gesicht, uns den Rücken
  brief: C((g) => {
    g.box(0.21, 0.28, 0.008, 0, 0.55, 0.28, PAPER, { rx: 0.7 });
    for (let k = 0; k < 5; k++) g.box(0.15 - (k === 4 ? 0.06 : 0), 0.01, 0.006, k === 4 ? -0.03 : 0, 0.755 - k * 0.034, 0.336 - k * 0.029, 0x35506b, { rx: 0.7 });
    g.ball(0.02, 0, 0.665, 0.292, 0xc8352b, { sz: 0.4, rx: 0.7 }, 6);
  }),
  // Weiß mit rotem Rand, hängt an einem Zipfel über Eck herunter
  taschentuch: R((g) => g.at(0, 0.01, 0.03, Math.PI / 2, () => {
    const l = 0.24, o = { rz: Math.PI / 4 }, m = -l * Math.SQRT1_2;
    g.box(l, l, 0.006, 0, m - l / 2, 0, PAPER, o);
    for (const s of [-1, 1]) for (const [x, y] of [[s * 0.43, 0], [0, s * 0.43]] as const) g.box(x ? 0.012 : l * 0.86, x ? l * 0.86 : 0.012, 0.009, ((x - y) * l) * Math.SQRT1_2, m + (x + y) * l * Math.SQRT1_2 - (x ? l * 0.43 : 0.006), 0, 0xc8352b, o);
  })),
  buch: C((g) => book(g, 0.665, 0.275, 0x7a2b2b)),
  noten: C((g) => {
    book(g, 0.665, 0.275, 0x2f5f4a);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.box(0.11, 0.004, 0.006, s * 0.085, 0.71 - k * 0.028, 0.24 + k * 0.03, 0x3a3436, { rx: 0.75, rz: s * 0.16 });
  }),
  zeitung: C((g) => {
    for (const s of [-1, 1]) {
      g.box(0.2, 0.3, 0.006, s * 0.095, 0.56, 0.3, 0xece6d8, { ry: s * 0.3, rx: -0.25 });
      g.box(0.13, 0.03, 0.006, s * 0.09, 0.8, 0.265, 0x3a3436, { ry: s * 0.3, rx: -0.25 });
      for (let k = 0; k < 4; k++) g.box(0.15, 0.008, 0.006, s * 0.093, 0.755 - k * 0.032, 0.276 + k * 0.008, 0x8a857c, { ry: s * 0.3, rx: -0.25 });
    }
  }),
  klemmbrett: C((g) => {
    g.box(0.21, 0.29, 0.014, 0, 0.54, 0.285, 0x8a5f3c, { rx: 0.7 });
    g.box(0.18, 0.24, 0.01, 0, 0.56, 0.274, PAPER, { rx: 0.7 });
    g.box(0.07, 0.03, 0.022, 0, 0.768, 0.36, IRON, { rx: 0.7 });
  }),
  schaufel: R((g) => {
    g.beam([-0.02, 0.24, -0.15], [0.045, -0.34, 0.3], 0.0145, WOOD);
    g.beam([-0.065, 0.24, -0.15], [0.03, 0.24, -0.15], 0.013, WOOD);
    g.box(0.24, 0.23, 0.02, 0.05, -0.5, 0.365, 0x3f6fa8, { rx: -0.75 });
    for (const s of [-1, 1]) g.box(0.016, 0.23, 0.05, 0.05 + s * 0.12, -0.5, 0.38, 0x3f6fa8, { rx: -0.75 });
  }),
  besen: R((g) => {
    g.beam([-0.02, 0.36, -0.1], [0.05, -0.5, 0.24], 0.0135, 0x9a744a);
    g.add(loft([[0, 0.12], [0.1, 0.09], [0.2, 0.035], [0.21, 0]], 9, 0.55), 0.057, -0.68, 0.3, 1, 1, 1, 0xd9ae5a, { rx: -0.36 });
    g.torus(0.048, 0.012, 0.05, -0.53, 0.25, 0xc8352b, { rx: HALF - 0.36, sy: 0.7 });
  }),
  heugabel: R((g) => {
    g.beam([0, 0.35, -0.12], [0.03, -0.42, 0.2], 0.0135, WOOD);
    for (const x of [-0.05, 0, 0.05]) g.beam([0.03 + x, -0.42, 0.2], [0.03 + x, -0.6, 0.32], 0.007, IRON);
    g.beam([-0.02, -0.42, 0.2], [0.08, -0.42, 0.2], 0.008, IRON);
  }),
  taktstock: R((g) => {
    g.beam([0, 0, 0.02], [0.03, 0.18, 0.2], 0.0065, PAPER);
    g.ball(0.018, 0, 0, 0.02, DARK, {}, 6);
  }),
  trompete: K((g) => {
    g.beam([0, 0.918, 0.175], [0, 0.918, 0.42], 0.0115, GOLD);
    bell(g, 0, 0.918, 0.4, 0.078, 0.17);
    g.torus(0.045, 0.0115, 0, 0.89, 0.33, GOLD, { ry: HALF, sx: 1.9 });
    for (const z of [0.3, 0.33, 0.36]) g.cyl(0.0125, 0.0125, 0.1, 0, 0.86, z, 0xf0d58a, {}, 7);
  }),
  posaune: K((g) => {
    for (const y of [0.915, 0.845]) g.beam([0, y, 0.175], [0, y - 0.02, 0.66], 0.0095, GOLD);
    g.beam([0, 0.895, 0.66], [0, 0.825, 0.66], 0.0105, GOLD);
    g.beam([0.05, 0.95, -0.12], [0.05, 0.945, 0.3], 0.0095, GOLD);
    bell(g, 0.05, 0.945, 0.24, 0.088, 0.22);
    g.beam([0.05, 0.95, -0.12], [0, 0.845, -0.05], 0.0095, GOLD);
    g.beam([0, 0.845, -0.05], [0, 0.845, 0.18], 0.0095, GOLD);
  }),
  tuba: C((g) => {
    g.torus(0.145, 0.047, 0.03, 0.6, 0.265, 0xd9a83a, { sy: 1.28 });
    g.cyl(0.038, 0.05, 0.34, 0.16, 0.6, 0.265, 0xd9a83a, {}, 10);
    bell(g, 0.16, 0.86, 0.265, 0.2, 0.3, GOLD, 0);
    g.beam([0, 0.8, 0.24], [0, 0.915, 0.185], 0.0115, GOLD);
    for (const x of [-0.03, 0.01, 0.05]) g.cyl(0.0135, 0.0135, 0.12, x, 0.56, 0.31, 0xf0d58a, {}, 7);
  }),
  // Hängt an der linken Hand, der Koffer dazu rechts; siehe `hang`.
  wunschbrief: R((g) => {
    // Aufrecht gebaut und erst im Ganzen vorn zu sehen: Lasche, Siegel und innen die Anschrift.
    g.box(0.25, 0.17, 0.01, -0.05, 0.05, 0.01, PAPER);
    for (const s of [-1, 1]) g.beam([-0.05 + s * 0.12, 0.13, 0.017], [-0.05, 0.045, 0.017], 0.006, 0xb8a27c);
    g.ball(0.032, -0.05, 0.045, 0.018, 0xc8352b, { sz: 0.5 }, 7);
    for (let k = 0; k < 3; k++) g.box(0.13 - k * 0.03, 0.01, 0.004, -0.05, 0.075 - k * 0.03, 0.004, 0x35506b);
  }),
  koffer: R((g) => {
    g.box(0.1, 0.22, 0.32, 0, -0.27, 0, 0x7a4a26);
    for (const z of [-0.1, 0.1]) g.box(0.108, 0.226, 0.026, 0, -0.273, z, 0xd8a94a);
    for (const z of [-0.05, 0.05]) g.beam([0, -0.055, z], [0, 0.0, z * 0.7], 0.008, 0x4a2f1f);
    g.beam([0, 0.0, -0.036], [0, 0.0, 0.036], 0.0115, 0x4a2f1f);
    g.box(0.006, 0.075, 0.09, -0.052, -0.2, 0.0, 0xf2e3c4);
  }),
  schirm: R((g) => {
    g.beam([0, -0.16, 0], [0, 0.9, 0.02], 0.0105, 0x2a2a2e);
    g.torus(0.03, 0.0095, 0.028, -0.165, 0, WOOD);
    const k = [0xe04a3a, 0xf4ead6];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, p = (q: number, r: number, y: number) => [Math.sin(q) * r, y, Math.cos(q) * r];
      const v = [p(a, 0.42, 0.68), p(b, 0.42, 0.68), p(b, 0.25, 0.84), p(a, 0.25, 0.84)], t = [0, 0.91, 0];
      const t3 = [v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!, v[3]!, v[2]!, t];
      const m = new THREE.BufferGeometry();
      m.setAttribute('position', new THREE.Float32BufferAttribute([...t3, ...[...t3].reverse()].flat(), 3));
      m.computeVertexNormals();
      g.add(m, 0, 0, 0.02, 1, 1, 1, k[i % 2]!);
    }
    g.ball(0.016, 0, 0.93, 0.02, GOLD, {}, 6);
  }),
  stuhl: { on: 'boden', make: (g) => {
    g.box(0.34, 0.034, 0.32, 0, 0.35, 0.45, 0x9a6b42);
    for (const x of [-0.15, 0.15]) {
      for (const z of [0.31, 0.59]) g.beam([x, 0.02, z], [x, 0.36, z], 0.017, DARK);
      g.beam([x, 0.36, 0.31], [x, 0.66, 0.29], 0.017, DARK);
      g.beam([x, 0.02, 0.24], [x, 0.02, 0.68], 0.012, IRON);
    }
    for (const y of [0.48, 0.58]) g.box(0.32, 0.05, 0.022, 0, y, 0.297, 0x9a6b42);
  } },
  wurst: R((g) => void g.cyl(0.03, 0.03, 0.26, 0, -0.13, 0.03, 0x9a4a26, { rz: HALF }, 7)),
  fähnchen: R((g) => {
    g.beam([0, -0.08, 0], [0, 0.38, 0.03], 0.0075, WOOD);
    for (const [i, c] of [0xc8352b, PAPER, 0x2f7a55].entries()) g.box(0.17, 0.045, 0.006, -0.09, 0.335 - i * 0.045, 0.03, c, { ry: 0.12 });
  }),
  eimer: R((g) => eimer(g)),
  gießkanne: R((g) => {
    g.cyl(0.085, 0.095, 0.17, 0, -0.24, 0.0, 0x4a8a72, {}, 12);
    g.beam([0, -0.18, 0.08], [0, -0.04, 0.24], 0.0135, 0x4a8a72);
    g.torus(0.075, 0.009, 0, -0.06, 0, 0x4a8a72, { ry: HALF });
  }),
  fernrohr: K((g) => {
    for (const [z, r, c] of [[0.18, 0.026, GOLD], [0.29, 0.031, 0x7a4a26], [0.41, 0.036, GOLD]] as const) g.cyl(r, r, 0.13, 0.06, 0.935, z + 0.065, c, { rx: HALF }, 10);
  }),
  glaspfeife: K((g) => {
    g.beam([0, 0.918, 0.175], [0, 0.8, 0.66], 0.0085, IRON);
    g.ball(0.075, 0, 0.785, 0.71, 0xff9a4a, { glow: -1.3, sy: 0.92 }, 12);
    g.ball(0.028, 0, 0.798, 0.655, 0xffd08a, { glow: -1.8 }, 8);
  }),
  strickzeug: C((g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.15, 0.74, 0.24], [-s * 0.07, 0.65, 0.31], 0.008, WOOD);
      g.ball(0.016, s * 0.15, 0.74, 0.24, WOOD);
    }
    g.box(0.15, 0.17, 0.018, 0, 0.56, 0.3, 0xc8352b, { rx: -0.25 });
    for (let i = 0; i < 4; i++) g.box(0.152, 0.012, 0.02, 0, 0.51 + i * 0.036, 0.315 - i * 0.009, 0xf4ead6, { rx: -0.25 });
  }),
  papierflieger: R((g) => {
    for (const s of [-1, 1]) g.add(new THREE.BufferGeometry().setFromPoints([[0, 0.03, 0.16], [s * 0.075, 0.045, -0.1], [0, 0.03, -0.1], [0, 0.03, -0.1], [s * 0.075, 0.045, -0.1], [0, 0.03, 0.16]].map(([x, y, z]) => new THREE.Vector3(x, y, z))).setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], 3)), 0, 0, 0.02, 1, 1, 1, PAPER);
    g.box(0.006, 0.045, 0.24, 0, -0.012, 0.03, 0xe6e0d2);
  }),
  stock: R((g) => {
    g.beam([0, 0.02, 0], [0, -0.48, 0.05], 0.0125, 0x7a5230);
    g.beam([0, 0.02, -0.04], [0, 0.02, 0.05], 0.0145, 0x7a5230);
  }),
  hammer: R((g) => {
    g.beam([0, -0.05, -0.02], [0, 0.1, 0.17], 0.0125, WOOD);
    g.box(0.05, 0.05, 0.14, 0, 0.08, 0.18, IRON, { rx: 0.85 });
  }),
  heu: C((g) => {
    for (let k = 0; k < 9; k++) g.ball(0.13, Math.sin(k * 2.4) * 0.15, 0.58 + (k % 3) * 0.07, 0.3 + Math.cos(k * 2.4) * 0.08, k % 2 ? 0xd9b45a : 0xc79c42, { sy: 0.6 }, 6);
    for (let k = 0; k < 8; k++) g.beam([Math.sin(k * 2.1) * 0.12, 0.64, 0.3 + Math.cos(k * 2.1) * 0.06], [Math.sin(k * 2.1) * 0.29, 0.6 + (k % 3) * 0.08, 0.31 + Math.cos(k * 2.1) * 0.14], 0.007, 0xe6c874);
  }),
  tüte: R((g) => {
    g.box(0.13, 0.19, 0.09, 0, -0.06, 0.05, 0xc99a63);
    for (const s of [-1, 0, 1]) g.ball(0.034, s * 0.034, 0.135, 0.05 + (s ? 0 : 0.02), 0xb8763a, { sy: 1.2 }, 6);
  }),
  schneeball: R((g) => g.ball(0.055, 0, 0.0, 0.05, 0xf2f6fc, {}, 9)),
  ski: { on: 'boden', make: (g) => {
    for (const s of [-1, 1]) {
      g.box(0.07, 0.016, 1.05, s * 0.09, 0.012, 0.04, 0xd9a83a);
      g.box(0.07, 0.016, 0.15, s * 0.09, 0.03, 0.62, 0xc8352b, { rx: -0.42 });
      g.box(0.075, 0.02, 0.12, s * 0.09, 0.024, 0.03, 0x3a3436);
      g.beam([s * 0.25, 0.6, 0.24], [s * 0.3, 0.05, -0.3], 0.009, IRON);
      g.cyl(0.045, 0.045, 0.008, s * 0.295, 0.1, -0.25, 0x3a3436, { rx: 0.7 }, 9);
    }
  } },
  /** Gebaut am linken Fuß, der rechte liegt gespiegelt gleich */
  kufe: { on: 'fuß', make: (g) => {
    g.box(0.012, 0.022, 0.24, 0, -0.018, 0.035, 0xc9d2dc);
    g.beam([0, -0.005, 0.15], [0, 0.022, 0.178], 0.006, 0xc9d2dc);
    for (const z of [-0.03, 0.09]) g.box(0.02, 0.018, 0.02, 0, -0.002, z, 0x8a929c);
  } },
};

const LACE = 0xd8241c;
/** Zugsachen, Leine und Schnürsenkel; Lage setzt die Ansicht. */
export const GEAR: Readonly<Record<string, (g: Geo) => void>> = {
  /** Einheitsseil von z = 0 bis 1 */
  leine: (g) => g.beam([0, 0, 0], [0, 0, 1], 1, 0x8a3a2a),
  senkel: (g) => g.beam([0, 0, 0], [0, 0, 1], 1, LACE),
  /** Farbklecks auf der Nase, Lage wie der Kopf */
  farbnase: (g) => g.ball(0.062, 0, 0.973, 0.172, 0xc4261c, {}, 9),
  /** Kleine Laterne, hängt am Bügel unter der Hand */
  windlicht: (g) => {
    g.torus(0.034, 0.006, 0, -0.02, 0.03, DARK, {});
    g.cone(0.062, 0.05, 0, -0.075, 0.03, 0x4a3a2c, {}, 8);
    g.cyl(0.044, 0.044, 0.1, 0, -0.15, 0.03, 0xffb14a, { glow: -3 }, 8);
    for (let i = 0; i < 4; i++) g.beam([Math.sin(i * HALF + 0.8) * 0.048, -0.2, 0.03 + Math.cos(i * HALF + 0.8) * 0.048], [Math.sin(i * HALF + 0.8) * 0.048, -0.1, 0.03 + Math.cos(i * HALF + 0.8) * 0.048], 0.006, 0x4a3a2c);
    g.cyl(0.06, 0.056, 0.02, 0, -0.21, 0.03, 0x4a3a2c, {}, 8);
  },
  /** Schnürung auf dem Spann, am linken Fuß gebaut. Der Ursprung liegt zwischen den beiden Reihen. */
  schnürung: (g) => {
    for (const s of [-1, 1]) g.beam([-0.03, 0.004 - s * 0.006, s * 0.013], [0.03, 0.004 - s * 0.006, s * 0.013], 0.0085, LACE);
  },
  schleife: (g) => {
    for (const s of [-1, 1]) {
      g.torus(0.03, 0.0095, s * 0.036, 0.026, 0.012, LACE, { sy: 0.72, rx: -0.75, rz: s * 0.35 });
      g.beam([s * 0.006, 0.012, 0.012], [s * 0.05, -0.012, 0.05], 0.0085, LACE);
    }
    g.ball(0.015, 0, 0.016, 0.014, LACE, {}, 7);
  },
  schlitten: (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.17, 0.03, -0.42], [s * 0.17, 0.03, 0.34], 0.017, IRON);
      g.beam([s * 0.17, 0.03, 0.34], [s * 0.17, 0.12, 0.48], 0.017, IRON);
      g.beam([s * 0.17, 0.12, 0.48], [s * 0.17, 0.22, 0.42], 0.017, WOOD);
      for (const z of [-0.3, 0.2]) g.beam([s * 0.17, 0.03, z], [s * 0.15, 0.2, z], 0.015, WOOD);
    }
    for (const x of [-0.13, -0.045, 0.045, 0.13]) g.box(0.07, 0.022, 0.8, x, 0.2, -0.02, x < 0 ? 0xc79a62 : 0xb98a54);
    g.beam([-0.17, 0.2, 0.42], [0.17, 0.2, 0.42], 0.014, 0xc8352b);
  },
  handwagen: (g) => {
    g.box(0.44, 0.03, 0.66, 0, 0.2, 0, WOOD);
    for (const s of [-1, 1]) {
      g.box(0.025, 0.16, 0.66, s * 0.21, 0.22, 0, 0x4a7a5a);
      g.box(0.42, 0.16, 0.025, 0, 0.22, s * 0.32, 0x4a7a5a);
      for (const z of [-0.2, 0.2]) {
        g.torus(0.115, 0.018, s * 0.25, 0.13, z, DARK, { ry: HALF });
        for (let i = 0; i < 3; i++) g.beam([s * 0.25, 0.13 + Math.sin(i * 1.047) * 0.11, z + Math.cos(i * 1.047) * 0.11], [s * 0.25, 0.13 - Math.sin(i * 1.047) * 0.11, z - Math.cos(i * 1.047) * 0.11], 0.009, WOOD);
      }
    }
  },
  kinderwagen: (g) => {
    g.add(loft([[0, 0.1], [0.02, 0.17], [0.16, 0.2], [0.165, 0.18], [0.12, 0.15], [0.12, 0]], 12, 1.45), 0, 0.27, 0, 1, 1, 1, 0x3f6f92);
    g.ball(0.2, 0, 0.44, 0.12, 0x35607f, { sy: 0.95, sz: 0.8 }, 12);
    g.ball(0.13, 0, 0.41, -0.06, 0xf4ead6, { sy: 0.4, sz: 1.2 }, 9);
    for (const s of [-1, 1]) {
      for (const z of [-0.17, 0.17]) g.torus(0.085, 0.012, s * 0.18, 0.1, z, 0xd9d4ca, { ry: HALF });
      g.beam([s * 0.15, 0.3, -0.2], [s * 0.15, 0.64, -0.42], 0.0095, IRON);
      g.beam([s * 0.18, 0.1, -0.17], [s * 0.1, 0.3, 0.1], 0.0085, IRON);
      g.beam([s * 0.18, 0.1, 0.17], [s * 0.1, 0.3, -0.1], 0.0085, IRON);
    }
    g.beam([-0.17, 0.64, -0.42], [0.17, 0.64, -0.42], 0.013, DARK);
  },
  pferdeschlitten: (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.42, 0.05, -0.95], [s * 0.42, 0.05, 0.75], 0.026, IRON);
      g.beam([s * 0.42, 0.05, 0.75], [s * 0.42, 0.3, 1.02], 0.026, IRON);
      g.beam([s * 0.42, 0.3, 1.02], [s * 0.42, 0.42, 0.92], 0.024, GOLD);
      for (const z of [-0.65, 0.45]) g.beam([s * 0.42, 0.05, z], [s * 0.36, 0.34, z], 0.022, DARK);
      g.box(0.04, 0.34, 1.25, s * 0.42, 0.36, -0.2, 0x9b2f28, { rz: -s * 0.1 });
      g.beam([s * 0.44, 0.71, -0.82], [s * 0.44, 0.71, 0.42], 0.019, GOLD);
      g.beam([s * 0.3, 0.4, 0.6], [s * 0.3, 0.72, 2.0], 0.02, WOOD);
      g.cyl(0.055, 0.055, 0.12, s * 0.5, 0.72, 0.42, 0xffc25a, { glow: -2.2 }, 8);
      g.cone(0.07, 0.06, s * 0.5, 0.84, 0.42, 0x3a2a1c, {}, 8);
    }
    g.box(0.84, 0.05, 1.3, 0, 0.33, -0.2, 0x7a2420);
    g.box(0.8, 0.48, 0.06, 0, 0.4, 0.44, 0x9b2f28, { rx: -0.25 });
    g.box(0.8, 0.62, 0.07, 0, 0.38, -0.84, 0x9b2f28, { rx: 0.2 });
    for (const z of [-0.55, 0.12]) {
      g.box(0.76, 0.09, 0.32, 0, 0.36 + 0.05, z, 0x5a3a28);
      g.box(0.72, 0.05, 0.3, 0, 0.5, z, 0x2f5f4a);
    }
  },
};
