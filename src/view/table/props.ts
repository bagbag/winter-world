/** Noch nicht gebaut: rohe Platte mit Material und Werkzeug in wirklicher Größe. Eine Einheit ist rund ein Zentimeter. */
import * as THREE from 'three';
import { TAU, makeRng, noise2, smooth } from '../../core/math.ts';
import { rawLevel, type RegionKey } from '../../world/table/index.ts';
import type { Geo } from '../geo.ts';

const D = { snow: 0 } as const;
const WOOD = 0xe0ba80, STEEL = 0xaab2b8, IRON = 0x4a4f55, RED = 0xb5342f, BLUE = 0x2f5f94, YELLOW = 0xf0b93a, CREAM = 0xf1e4c8;

/** Tuch über Kisten: hängt zwischen den Buckeln durch und fällt am Rand auf die Platte. */
function cloth(g: Geo, x: number, z: number, ry: number, w: number, d: number, lumps: readonly (readonly [x: number, z: number, r: number, h: number])[], color: number, stripe?: number): void {
  const n = 34, m = Math.round((n * d) / w), pos: number[] = [], col: number[] = [], A = new THREE.Color(color), B = new THREE.Color(stripe ?? color);
  const y = (u: number, v: number) => {
    let h = 0;
    for (const [lx, lz, r, H] of lumps) h = Math.max(h, H * smooth(r * 1.7, r * 0.8, Math.hypot(u - lx, v - lz)));
    const edge = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v));
    return Math.max(0.12, h * smooth(0, 5, edge) + (noise2(u * 0.35 + color, v * 0.35) - 0.4) * 1.5 * smooth(0, 3, edge));
  };
  const at = (i: number, j: number): [number, number, number] => { const u = (i / n - 0.5) * w, v = (j / m - 0.5) * d; return [u + (noise2(j * 0.6, color) - 0.5) * 1.4, y(u, v), v + (noise2(i * 0.6, 3) - 0.5) * 1.4]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), e = at(i + 1, j), q = stripe !== undefined && (i % 6 === 1 || j % 6 === 1) ? B : A;
    pos.push(...a, ...b, ...c, ...a, ...c, ...e);
    for (let k = 0; k < 6; k++) col.push(q.r, q.g, q.b);
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  b.computeVertexNormals();
  g.add(b, x, 0, z, 1, 1, 1, 0xffffff, { ry, snow: 0 });
}
const pencil = (g: Geo, x: number, z: number, ry: number, color = YELLOW): void => g.at(x, 0, z, ry, () => {
  g.beam([-7, 0.42, 0], [6, 0.42, 0], 0.42, color, D).beam([6, 0.42, 0], [7, 0.42, 0], 0.3, WOOD, D).beam([7, 0.42, 0], [7.5, 0.42, 0], 0.13, 0x2a2623, D).beam([-7.8, 0.42, 0], [-7, 0.42, 0], 0.44, 0xb9bfc4, D).beam([-8.6, 0.42, 0], [-7.8, 0.42, 0], 0.4, 0xe79aa6, D);
});
const hammer = (g: Geo, x: number, z: number, ry: number): void => g.at(x, 0, z, ry, () => {
  g.beam([-12, 0.9, 0], [10, 1.1, 0], 0.8, 0xb98a50, D).beam([-13, 0.9, 0], [-6, 0.92, 0], 0.95, RED, D);
  g.box(2.6, 2.4, 6.6, 11, 0, 0.8, IRON, D).box(2.2, 1.2, 4, 11, 0.6, -4, IRON, D);
});
/** Leimtopf mit Pinsel, der Leim ist schon übergelaufen */
const glue = (g: Geo, x: number, z: number, ry = 0): void => g.at(x, 0, z, ry, () => {
  g.cyl(3.4, 3.1, 6.2, 0, 0, 0, CREAM, D, 20).cyl(3.6, 3.6, 0.5, 0, 6, 0, 0xd9cdb2, D, 20).cyl(3, 3, 0.1, 0, 6.42, 0, 0xfffbe6, D, 20).box(4.6, 3, 0.2, 0, 1.6, 3.12, BLUE, D);
  g.beam([0.6, 5, 0], [6.5, 13.5, -2], 0.42, 0xb98a50, D).cyl(4.6, 5.4, 0.14, 1.2, 0, 2.4, 0xf7efc6, D, 18).cyl(0.7, 0.9, 5.4, 1.8, 0.4, 3, 0xf7efc6, D, 8);
});
const ruler = (g: Geo, x: number, z: number, ry: number, len = 30): void => g.at(x, 0, z, ry, () => {
  g.box(len, 0.25, 3, 0, 0, 0, 0xe9c65a, D);
  for (let i = 0; i <= len; i++) g.box(0.1, 0.02, i % 5 ? 0.7 : 1.3, i - len / 2, 0.25, i % 5 ? 1.1 : 0.8, 0x3a332c, D);
});
const roll = (g: Geo, x: number, z: number, ry: number, len: number, r: number, color: number, core: number): void => g.at(x, 0, z, ry, () => {
  g.cyl(r, r, len, 0, r - len / 2, 0, color, { rz: Math.PI / 2, snow: 0 }, 20);
  for (const s of [-1, 1]) g.cyl(r * 0.45, r * 0.45, 0.14, s * (len / 2 + 0.02), r - 0.07, 0, core, { rz: Math.PI / 2, snow: 0 }, 14);
  g.box(len, 0.08, r * 2.4, 0, 0, r * 1.2, color, D);
});
const planks = (g: Geo, x: number, z: number, ry: number, n: number, len: number, seed: number): void => g.at(x, 0, z, ry, () => {
  const rng = makeRng(seed);
  for (let i = 0; i < n; i++) g.box(len * (0.85 + rng() * 0.2), 1, 3.4, (rng() - 0.5) * 3, Math.floor(i / 3) * 1.05, ((i % 3) - 1) * 3.7 + (rng() - 0.5) * 0.5, [WOOD, 0xd3a869, 0xe8c78e][i % 3]!, { ry: (rng() - 0.5) * 0.06, snow: 0 });
});
const jar = (g: Geo, x: number, z: number, color: number, h = 6, r = 2.6, lid = 0xc9ced4): void => { g.cyl(r, r, h, x, 0, z, color, D, 18).cyl(r * 1.06, r * 1.06, 0.9, x, h, z, lid, D, 18); };
const sack = (g: Geo, x: number, z: number, ry: number, color: number, mark: number): void => g.at(x, 0, z, ry, () => {
  g.box(17, 21, 8.5, 0, 0, 0, color, D).roof(17, 3, 8.5, 0, 21, 0, color, D).box(11.5, 8, 0.15, 0, 6.5, 4.3, mark, D).box(13.5, 1, 0.15, 0, 17, 4.3, mark, D).box(17.4, 0.7, 1.2, 0, 23.2, 0, 0xc9bda6, D);
  g.cyl(6, 9.5, 0.8, 9, 0, 6, 0xf5f1e9, D, 14).cone(5, 2.4, 9, 0.5, 6, 0xf7f3ec, D, 14);
});
const tin = (g: Geo, x: number, z: number, color: number, r = 4, h = 8): void => { g.cyl(r, r, h, x, 0, z, 0xb9bfc4, D, 20).cyl(r * 1.01, r * 1.01, h * 0.6, x, h * 0.18, z, color, D, 20).cyl(r * 1.05, r * 1.05, 0.4, x, h, z, 0xd5d9dc, D, 20).cyl(r * 0.8, r * 0.8, 0.08, x, h + 0.38, z, color, D, 20); };
const bookPile = (g: Geo, x: number, z: number, ry: number, colors: readonly number[]): void => g.at(x, 0, z, ry, () => {
  const rng = makeRng(colors.length * 31);
  let y = 0;
  for (const c of colors) { const h = 2 + rng() * 1.6, w = 20 + rng() * 4, d = 14 + rng() * 2; g.box(w, h, d, (rng() - 0.5) * 1.2, y, 0, c, D).box(w - 0.7, h - 0.7, d, 0.3, y + 0.35, 0.5, 0xe9d9b2, D); y += h; }
  // Mit Schnur gebündelt
  for (const s of [-1, 1]) g.box(s > 0 ? 24.6 : 0.4, y + 0.3, s > 0 ? 0.4 : 17.4, 0, 0, 0.3, 0xc9ad78, D);
  g.torus(1.3, 0.24, -1.2, y + 0.8, 0.3, 0xc9ad78, { rx: 0.5, snow: 0 }).torus(1.3, 0.24, 1.2, y + 0.8, 0.3, 0xc9ad78, { rx: 0.5, ry: 0.5, snow: 0 });
});
const yarn = (g: Geo, x: number, z: number, r: number, color: number): void => {
  g.ball(r, x, r * 0.94, z, color, D, 16);
  const dark = new THREE.Color(color).multiplyScalar(0.82).getHex();
  for (let i = 0; i < 7; i++) g.torus(r * (0.72 + (i % 3) * 0.1), r * 0.045, x + Math.sin(i * 2.4) * r * 0.42, r * 0.94 + Math.cos(i * 1.7) * r * 0.4, z + Math.cos(i * 2.4) * r * 0.42, dark, { rx: i * 0.9, ry: i * 1.3, snow: 0 });
};
/** Drahtgitter als aufrecht stehende Rolle */
const meshRoll = (g: Geo, x: number, z: number, r: number, h: number): void => {
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, b = a + 1.05; for (const s of [a - 1.05, b]) g.beam([x + Math.cos(a) * r, 0, z + Math.sin(a) * r], [x + Math.cos(s) * r, h, z + Math.sin(s) * r], 0.14, 0xa9adb0, D); }
  for (const y of [0.2, h / 2, h]) g.torus(r, 0.2, x, y, z, 0xb9bdc0, { rx: Math.PI / 2, snow: 0 });
};
const clampTool = (g: Geo, x: number, z: number, ry: number): void => g.at(x, 0, z, ry, () => {
  g.box(26, 1.1, 2.2, 0, 0, 0, STEEL, D).box(2.6, 1.7, 9, -12, 0, 4, RED, D).box(2.6, 1.7, 9, 4, 0, 4, RED, D).beam([-10, 1, 7.4], [8, 1, 7.4], 0.55, STEEL, D).beam([8, 1, 7.4], [15, 1, 7.4], 1.2, 0xb98a50, D);
});

/** Je Region ein eigener Arbeitsplatz. Die Lagen lassen Ring, Straßen und die Skizze auf der Platte frei. */
const BENCH: Readonly<Record<Exclude<RegionKey, 'stadt'>, (g: Geo) => void>> = {
  harzmeer: (g) => {
    // Gießharz: Dosen, Folie, Rührstäbe
    tin(g, -96, 118, 0x115e6c, 7, 13), tin(g, -80, 112, 0x4fa9a4, 7, 13), tin(g, -88, 126, 0xe6cf9c, 4.5, 7), jar(g, 6, 120, 0xe2c288, 11, 4.6), jar(g, 18, 116, 0xd8b36c, 8, 4);
    cloth(g, 62, 114, 0.12, 62, 38, [[-14, -4, 9, 12], [8, 4, 11, 9], [20, -8, 6, 6]], 0xb7d3da);
    roll(g, -16, 188, 0.4, 26, 3.6, 0xd6ecee, 0x8a6a44), planks(g, 160, 118, 1.3, 5, 34, 3), pencil(g, 30, 196, -0.5, RED), glue(g, 164, 182), hammer(g, 40, 220, 0.3);
  },
  wollweiden: (g) => {
    // Handarbeitskorb statt Baustelle
    g.at(-196, 0, 200, 0.3, () => { g.cyl(17, 13.5, 12, 0, 0, 0, 0xb98a50, D, 22); for (let y = 1.6; y < 12; y += 2.4) g.torus(13.8 + y * 0.28, 0.6, 0, y, 0, 0x94683a, { rx: Math.PI / 2, snow: 0 }); g.torus(17, 1, 0, 12, 0, 0x94683a, { rx: Math.PI / 2, snow: 0 }); });
    for (const [x, z, r, c] of [[-202, 196, 6.5, 0xb4585f], [-190, 198, 6, 0xf0dcc0], [-196, 207, 6, 0x7d2c39]] as const) g.at(0, 8, 0, 0, () => yarn(g, x, z, r, c));
    yarn(g, -164, 214, 8, 0xb4585f), yarn(g, -152, 200, 5.5, 0x71896f), yarn(g, -340, 118, 7, 0x7d2c39);
    for (const s of [-1, 1]) g.beam([-192 + s * 2, 14, 198], [-172 + s * 9, 38, 186 + s * 5], 0.6, 0xd9c08c, D).ball(1.3, -172 + s * 9, 38, 186 + s * 5, RED, D, 10);
    cloth(g, -256, 176, -0.2, 56, 34, [[-12, 0, 9, 8], [12, -3, 8, 6]], 0xf0dcc0, 0xb4585f), ruler(g, -300, 226, 0.1, 40), pencil(g, -230, 224, 0.7), glue(g, -160, 98);
  },
  streichholzwald: (g) => {
    // Großpackung Streichhölzer, Flaschenbürsten im Bündel
    for (const [x, z, ry, y] of [[-232, 44, 0.2, 0], [-229, 45, 0.45, 12]] as const) g.at(x, y, z, ry, () => { g.box(40, 12, 22, 0, 0, 0, 0xc8302a, D).box(40.2, 9, 14, 0, 1.5, 0, 0xf4e3b4, D).box(30, 0.2, 14, 0, 12, 0, 0xf4e3b4, D).box(40.4, 4, 2, 0, 4, 11, 0x3f2c20, D); });
    const rng = makeRng(8);
    for (let i = 0; i < 34; i++) { const x = -196 + rng() * 34, z = 28 + rng() * 26, a = rng() * TAU; g.beam([x, 0.3, z], [x + Math.cos(a) * 8, 0.3, z + Math.sin(a) * 8], 0.3, 0xe3b970, D).ball(0.6, x + Math.cos(a) * 8.3, 0.5, z + Math.sin(a) * 8.3, RED, D, 7); }
    for (let i = 0; i < 9; i++) g.beam([-258 + i * 1.8, 1.4, -56], [-262 + i * 2.6, 1.6, -34], 1.5, i % 2 ? 0x2c5c4a : 0x35705a, D);
    g.torus(4.4, 0.7, -252, 1.8, -46, 0xc9ad78, { ry: 0, snow: 0 }), hammer(g, -216, -60, 0.5), glue(g, -156, -56, 1), planks(g, -160, 62, 0.05, 6, 38, 5), pencil(g, -270, 60, -0.3), ruler(g, -356, 42, 1.4, 34);
  },
  buecherkuppen: (g) => {
    bookPile(g, -340, -196, 0.3, [0x8a3436, 0x2f4d74, 0xb58635, 0x37644c]), bookPile(g, -182, -206, -0.25, [0x66486f, 0x96522f, 0x3f6a75]), bookPile(g, -350, -140, 1.2, [0x2f4d74, 0x74283f]);
    roll(g, -162, -98, 0.2, 34, 4, 0xf2e4c2, 0x8a6a44), roll(g, -166, -86, 0.25, 30, 3, BLUE, 0x8a6a44), cloth(g, -330, -100, 0.15, 48, 34, [[-8, 2, 9, 9], [10, -2, 7, 12]], 0x3f5f8f, 0xd9e2ee);
    // Lesebrille
    for (const s of [-1, 1]) g.torus(4.6, 0.36, -282 + s * 6, 0.5, -96, 0x3a2a22, { rx: Math.PI / 2, snow: 0 }).beam([-282 + s * 10.6, 0.5, -96], [-282 + s * 9, 0.6, -84], 0.35, 0x3a2a22, D);
    g.beam([-283.6, 0.7, -96], [-280.4, 0.7, -96], 0.35, 0x3a2a22, D), pencil(g, -252, -92, 0.8, BLUE), glue(g, -138, -170), ruler(g, -214, -216, -0.1, 40);
  },
  gipsgebirge: (g) => {
    sack(g, -90, -196, 0.35, 0xe9dcc4, BLUE), sack(g, -72, -204, -0.15, 0xe9dcc4, BLUE), meshRoll(g, 122, -206, 8, 26), cloth(g, -30, -132, 0.08, 66, 36, [[-16, 0, 11, 14], [12, 4, 10, 9]], 0xe8e6e0);
    // Mörteleimer mit Kelle
    g.cyl(10, 7.6, 14, 184, 0, -150, 0x30343a, D, 22).cyl(9.2, 9.2, 0.3, 184, 11.8, -150, 0xf5f1e9, D, 22).torus(10, 0.5, 184, 14, -150, 0x30343a, { rx: Math.PI / 2, snow: 0 }).beam([186, 11, -148], [194, 25, -142], 0.8, 0xb98a50, D);
    g.at(98, 0, -118, 0.6, () => { g.box(12, 0.4, 8, 0, 1.2, 0, STEEL, { rz: 0.06, snow: 0 }).beam([-6, 1.4, 0], [-11, 3.6, 0], 0.4, IRON, D).beam([-11, 3.6, 0], [-20, 3.2, 0], 1, RED, D); });
    for (let i = 0; i < 5; i++) g.box(26, 0.3, 18, 38 + i * 1.5, i * 0.3, -96 + i * 0.8, i % 2 ? 0xc9c6ba : 0xd9d6ca, { ry: 0.1 * i - 0.2, snow: 0 });
    glue(g, 66, -98), hammer(g, 152, -96, -0.2), planks(g, -88, -100, 0.1, 6, 40, 11), pencil(g, 126, -108, 0.4), jar(g, 180, -204, 0xeea3b4, 11, 5);
  },
  glutwinkel: (g) => {
    // Tontöpfe, Teelichter, feuerfeste Steine
    const pot = (x: number, z: number, r: number, tip = false) => (tip ? g.at(x, r, z, 0.6, () => g.cyl(r, r * 0.66, r * 1.7, 0, -r * 0.85, 0, 0xa5512f, { rz: Math.PI / 2 - 0.18, snow: 0 }, 22).cyl(r * 1.12, r * 1.12, r * 0.4, -r * 0.85, -r * 0.2 + r * 0.02, 0, 0xb4603b, { rz: Math.PI / 2 - 0.18, snow: 0 }, 22)) : g.cyl(r, r * 0.66, r * 1.7, x, 0, z, 0xa5512f, D, 22).cyl(r * 1.12, r * 1.12, r * 0.4, x, r * 1.5, z, 0xb4603b, D, 22));
    pot(232, -196, 11), pot(252, -204, 8), pot(236, -172, 7, true), cloth(g, 248, -170, 0.2, 10, 8, [], 0x6d5138);
    for (let i = 0; i < 9; i++) g.box(12, 6, 6, 356 - (i % 3) * 12.4, Math.floor(i / 3) * 6.1, -104 + (i % 2) * 0.6, [0xb4683f, 0xc27650, 0xa65a36][i % 3]!, { ry: (i % 4) * 0.02, snow: 0 });
    for (let i = 0; i < 6; i++) g.cyl(2, 2, 1.7, 258 + (i % 3) * 5, 0, -92 + Math.floor(i / 3) * 5, 0xd5d9dc, D, 16).cyl(1.8, 1.8, 0.2, 258 + (i % 3) * 5, 1.6, -92 + Math.floor(i / 3) * 5, 0xfbf3df, D, 16);
    cloth(g, 300, -98, -0.1, 52, 30, [[-10, 0, 9, 10], [11, 1, 7, 7]], 0x6b6f76), glue(g, 222, -132), hammer(g, 366, -150, 1.4), pencil(g, 296, -156, 0.3, RED), jar(g, 364, -132, 0x2b2526, 8, 4);
  },
  klemmenau: (g) => {
    // Lötkolben im Ständer, Zinn, Sortierkasten
    g.at(158, 0, -44, -0.3, () => { g.box(14, 1.4, 9, 0, 0, 0, IRON, D).box(6, 1, 5, 2, 1.4, 0, 0xe9c65a, D); for (let i = 0; i < 7; i++) g.torus(2.2 - i * 0.1, 0.24, -4 - i * 1.1, 4.4 + i * 0.7, 0, STEEL, { ry: Math.PI / 2, snow: 0 }); g.beam([-2, 3.4, 0], [-12, 9.6, 0], 0.5, STEEL, D).beam([-12, 9.6, 0], [-24, 17, 0], 1.7, BLUE, D); });
    g.cyl(5, 5, 7, 184, 0, -52, 0xc3c9cf, D, 20).cyl(6.4, 6.4, 0.7, 184, 0, -52, YELLOW, D, 20).cyl(6.4, 6.4, 0.7, 184, 7, -52, YELLOW, D, 20);
    g.at(168, 0, 48, 0.12, () => { g.box(46, 1, 28, 0, 0, 0, 0x7d8a94, D); const rng = makeRng(6), hue = [0xc8302a, 0x3f78b8, 0x3f9a62, 0xf0b93a, 0x26282c, 0xe0ac4c, 0xc3c9cf, 0x8a5a34]; for (let i = 0; i < 5; i++) g.box(0.6, 5, 28, -23 + i * 11.5, 0, 0, 0x93a0aa, D); for (const z of [-14, 0, 14]) g.box(46, 5, 0.6, 0, 0, z, 0x93a0aa, D); for (let i = 0; i < 8; i++) for (let k = 0; k < 12; k++) g.cyl(0.9, 0.9, 2.4, -17 + (i % 4) * 11.5 + (rng() - 0.5) * 8, 0.8 + rng() * 1.4, (i < 4 ? -7 : 7) + (rng() - 0.5) * 10, hue[i]!, { rz: rng() * 3, ry: rng() * 3, snow: 0 }, 8); });
    cloth(g, 346, 44, -0.15, 44, 36, [[-6, 2, 9, 11], [9, -4, 7, 8]], 0x2f6b4e, 0x8fc0a4), g.box(46, 0.5, 30, 340, 0, -6, 0x17664a, { ry: 0.3, snow: 0 }).box(20, 0.1, 3, 338, 0.5, -10, 0xdcae52, { ry: 0.3, snow: 0 });
    glue(g, 138, 34), pencil(g, 214, 50, 0.4), ruler(g, 300, 60, 0.05, 40);
  },
  vorlaeufig: (g) => {
    planks(g, 232, 104, 0.12, 12, 50, 21), planks(g, 300, 226, -0.05, 6, 40, 22), clampTool(g, 296, 100, 0.2), clampTool(g, 290, 118, -0.35);
    // Pläne: einer liegt offen, zwei sind gerollt
    g.box(46, 0.16, 32, 270, 0, 186, 0xc9dfe8, { ry: 0.16, snow: 0 });
    for (const [x, z, w, d] of [[260, 184, 14, 10], [277, 181, 9, 12], [276, 193, 15, 5]] as const) for (const s of [-1, 1]) g.box(w, 0.05, 0.4, x, 0.17, z + (s * d) / 2, BLUE, { ry: 0.16, snow: 0 }).box(0.4, 0.05, d, x + (s * w) / 2, 0.17, z, BLUE, { ry: 0.16, snow: 0 });
    roll(g, 244, 214, 0.5, 34, 2.6, 0xc9dfe8, 0x5d97b5), roll(g, 240, 222, 0.6, 34, 2.4, 0xd9e8ee, 0x5d97b5), cloth(g, 350, 120, 0.1, 46, 40, [[-8, 4, 10, 15], [10, -4, 8, 9]], 0xe6ddc9, 0x5d97b5);
    glue(g, 216, 190, 0.6), hammer(g, 312, 186, -0.6), pencil(g, 292, 200, 0.9), ruler(g, 214, 140, 1.5, 40), tin(g, 216, 124, 0xf0b93a);
  },
};
/** Alles Werkzeug einer noch nicht gebauten Region */
export function buildBench(g: Geo, key: Exclude<RegionKey, 'stadt'>): void {
  g.at(0, rawLevel(key), 0, 0, () => BENCH[key](g));
}
