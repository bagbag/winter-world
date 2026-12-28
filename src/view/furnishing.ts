/** Was im Bastelzimmer herumsteht und leise erzählt, wer hier baut: Kisten unter dem Tisch, der Bauplan und der Beistelltisch mit dem Zimmer im Zimmer. */
import * as THREE from 'three';
import { TAU, makeRng } from '../core/math.ts';
import { REGIONS, TABLE, type RegionKey } from '../world/table/index.ts';
import type { Geo } from './geo.ts';
import type { Print, Prints } from './table/prints.ts';

/** Grundfarbe jeder Gegend, wie man sie von oben sieht */
const HUE: Readonly<Record<RegionKey, number>> = { stadt: 0xdfe6ec, streichholzwald: 0x4d7567, klemmenau: 0x2f7a4e, gipsgebirge: 0xf0f0ec, buecherkuppen: 0xc9b68c, glutwinkel: 0x57352c, wollweiden: 0xa8434d, vorlaeufig: 0xa9c6da, harzmeer: 0x2b6a80 };

/** Beschriftete Kisten auf dem Teppich, je eine oder zwei an jeder Tischseite. `floor` ist der Boden. */
export function crates(g: Geo, prints: Prints, floor: number): void {
  const rng = makeRng(77), wood = 0xa98a60, edge = 0x8a6d48;
  /** Offene Holzkiste, die Aufschrift blickt nach `ry` */
  const crate = (x: number, z: number, ry: number, w: number, h: number, name: Print, fill: (y: number) => void) => {
    const d = w * 0.66, y = floor + 0.4;
    g.at(x, 0, z, ry, () => {
      g.stuff = 'holz';
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          g.box(w, h / 3 - 0.5, 0.9, 0, y + (k * h) / 3, (s * d) / 2, wood);
          g.box(0.9, h / 3 - 0.5, d, (s * w) / 2, y + (k * h) / 3, 0, wood);
        }
        for (const v of [-1, 1]) g.box(2.2, h + 0.4, 2.2, s * (w / 2 - 1), y, v * (d / 2 - 1), edge);
      }
      g.box(w - 1, 1, d - 1, 0, y + h * 0.55, 0, 0x4a3a2a);
      g.stuff = 'lack';
      fill(y + h * 0.55 + 1);
    });
    prints.put(name, w * 0.62, w * 0.3, [x + Math.sin(ry) * (d / 2 + 0.6), y + h * 0.5, z + Math.cos(ry) * (d / 2 + 0.6)], ry, (rng() - 0.5) * 0.06);
  };
  const Z = TABLE.z1 - 32, X = TABLE.x1 - 36;
  crate(-70, -Z, Math.PI, 46, 20, 'berge', (y) => { for (const [x, r] of [[-13, 9], [2, 12], [14, 8]] as const) g.cone(r, r * 1.7, x, y, 0, 0xd8d8d4, { ry: r }, 7); });
  crate(70, -Z + 4, Math.PI - 0.16, 40, 17, 'bäume', (y) => { for (let i = 0; i < 11; i++) g.cone(3.6, 11 + rng() * 6, -15 + i * 3, y, (i % 3) * 5 - 5, i % 2 ? 0x2f5a44 : 0x3b6a4c, { rz: (rng() - 0.5) * 0.5 }, 8); });
  crate(-170, Z, 0.12, 44, 16, 'schienen', (y) => { for (let i = 0; i < 5; i++) g.at(0, y + i * 1.4, 0, i * 0.35 - 0.7, () => { for (const s of [-1, 1]) g.box(44, 0.8, 0.8, 0, 0, s * 2.4, 0x7d7f80, { rz: (i - 2) * 0.05 }); }); });
  crate(120, Z + 2, -0.1, 42, 20, 'schnee', (y) => { g.ball(18, 0, y, 0, 0xe4e9ee, { sy: 0.42, sz: 0.62 }, 14); g.ball(9, 9, y + 5, 1, 0xeef1f4, { sy: 0.6 }, 10); });
  crate(X, -140, Math.PI / 2 + 0.1, 40, 18, 'häuser', (y) => { for (const [x, z, c, r] of [[-10, 2, 0xb5593f, 0.3], [3, -3, 0xd8b45c, -0.4], [12, 4, 0x6f93a8, 0.8]] as const) g.box(9, 11, 8, x, y - 2, z, c, { ry: r }); });
  // Ein zweiter Mond, falls der erste einmal ausfällt. Er übt schon.
  crate(-X, 70, -Math.PI / 2, 38, 18, 'mond', (y) => { g.ball(11, 0, y + 5, 0, 0xe8d9a2, { glow: 0.32, q: -1 }, 18); g.ball(2.2, -4, y + 12, 7, 0xc9b985, { glow: 0.2, q: -1 }, 8); g.ball(1.5, 3, y + 9, 9.6, 0xc9b985, { glow: 0.2, q: -1 }, 8); });
}

/** Der Bauplan des Tisches an der Wand, gezeichnet aus den wirklichen Grenzen. Mitte (x, y), Fläche nach +z. */
export function blueprint(g: Geo, x: number, y: number, z: number): void {
  const k = 60 / (TABLE.x1 - TABLE.x0), line = 0xb9d2e0;
  g.box(68, 50, 0.5, x, y - 27, z, 0x2c5874);
  for (const { bounds: b } of REGIONS) {
    const x0 = b.x0 * k, x1 = b.x1 * k, y0 = -b.z1 * k, y1 = -b.z0 * k;
    for (const v of [y0, y1]) g.box(x1 - x0, 0.35, 0.2, x + (x0 + x1) / 2, y + v - 0.17, z + 0.3, line);
    for (const u of [x0, x1]) g.box(0.35, y1 - y0, 0.2, x + u, y + y0, z + 0.3, line);
  }
  for (const [u, v] of [[-32, 21], [32, 21], [-32, -25], [32, -25]] as const) g.box(6, 2.4, 0.3, x + u, y + v, z + 0.4, 0xd8cfae, { rz: u * v > 0 ? -0.7 : 0.7 });
}

/** Beistelltisch zwischen Anlage und Ofen. Darauf entsteht das Zimmer selbst, im Maß 1:34, mit einem Tisch darin, auf dem alles wieder da ist. */
export const TINKER = { x: 450, y: -14, z: 178 } as const;
export function tinkering(g: Geo, prints: Prints, floor: number): void {
  const { x, y, z } = TINKER, oak = 0x8a6540, dark = 0x5a3d26;
  g.at(x, 0, z, 0, () => {
    g.stuff = 'holz';
    g.box(58, 2.4, 84, 0, y - 2.4, 0, oak);
    g.box(52, 5, 78, 0, y - 7.4, 0, dark);
    g.box(53, 1.6, 79, 0, floor + 10, 0, oak);
    for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(4, y - floor - 2.4, 4, s * 25, floor, v * 38, dark);
    g.stuff = 'lack';
    miniature(g, 2, y + 0.4, -16);
    // Die linke Wand liegt noch daneben, der Leim ist offen.
    g.box(29, 0.5, 8, 4, y, 13, 0x66756f);
    for (const u of [-8, 0, 8]) g.box(2.8, 0.1, 3.6, 4 + u, y + 0.5, 12.6, 0x9fb4c8);
    g.cyl(2.2, 2.4, 6.4, -18, y, 14, 0xe6e0cf, {}, 14);
    g.cone(1.6, 3, -18, y + 6.4, 14, 0xc4482f, {}, 12);
    g.box(3.6, 2.6, 0.2, -18, y + 1.8, 16.3, 0x3b6a8a);
    // Pinzette, Lineal, Bleistift, zwei winzige Stühle, die noch hineinmüssen
    for (const s of [-1, 1]) g.beam([-22, y + 0.3, 24], [-9, y + 0.3, 25 + s * 0.9], 0.22, 0xaeb4b8);
    g.box(30, 0.3, 3, 8, y, 27, 0xd9b54a, { ry: 0.08 });
    for (let i = 0; i < 14; i++) g.box(0.2, 0.06, i % 5 ? 0.9 : 1.6, -5 + i * 2, y + 0.3, 26.4 - i * 0.16, 0x3a2f1c);
    for (const [u, v, r] of [[18, 20, 0.5], [22.5, 19, -0.7]] as const) g.at(u, y, v, r, () => {
      g.box(1.7, 0.2, 1.7, 0, 0.9, 0, 0xb5593f);
      g.box(1.7, 1.5, 0.2, 0, 1, -0.75, 0xb5593f);
      for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) g.box(0.2, 0.9, 0.2, a, 0, b, dark);
    });
  });
  // Der Zettel lehnt an der Tischkante zur Anlage hin.
  prints.put('modell', 15, 6.4, [x - 27, y + 3.2, z + 27], -Math.PI / 2 + 0.25);
}

/** Das Zimmer im Zimmer: Mitte (x, z), Unterkante y. Die linke und die vordere Wand fehlen noch. */
function miniature(g: Geo, x: number, y: number, z: number): void {
  const w = 40, d = 29, h = 8, back = z - d / 2, right = x + w / 2, wall = 0x66756f, oak = 0x7a5233;
  g.box(w + 2, 0.6, d + 2, x, y, z, 0xc9a873);
  const f = y + 0.6;
  // Der Boden bekommt den Schein der beiden kleinen Lampen gleich mit.
  g.box(w, 0.12, d, x, f, z, 0x74513a, { glow: 0.11, q: -1 });
  g.box(27, 0.1, 18, x, f + 0.12, z + 1.5, 0x7b2f2c, { glow: 0.08, q: -1 });
  g.box(w - 0.05, h, 0.5, x, f, back, wall, { glow: 0.14, q: -1 });
  g.box(0.5, h, d - 0.05, right, f, z, wall, { glow: 0.14, q: -1 });
  for (const [a, b] of [[w, 0], [0, d]] as const) g.box(a || 0.7, 0.35, b || 0.7, a ? x : right, f + h, a ? back : z, oak);
  for (let i = -2; i <= 2; i++) {
    g.box(3.2, 4, 0.2, x + i * 5.6 - 1.4, f + 2.2, back + 0.3, 0xc9bda6);
    g.box(2.7, 3.5, 0.2, x + i * 5.6 - 1.4, f + 2.45, back + 0.4, 0x5f83b5, { glow: 0.4, q: -1 });
    g.box(0.2, 3.52, 0.2, x + i * 5.6 - 1.4, f + 2.44, back + 0.5, 0xc9bda6);
  }
  // Baum, Ofen, Lampe, Sessel an ihren wirklichen Plätzen
  const X = right - 3.1, Z = back + 2.8;
  for (let i = 0; i < 4; i++) g.cone(1.7 - i * 0.35, 2, X, f + 0.4 + i * 1.1, Z, 0x2c523d, {}, 9);
  for (let i = 0; i < 12; i++) g.ball(0.13, X + Math.cos(i * 2.4) * (1.5 - i * 0.1), f + 0.9 + i * 0.36, Z + Math.sin(i * 2.4) * (1.5 - i * 0.1), i % 2 ? 0xffb765 : 0xff6a4a, { glow: 1.2 }, 5);
  g.box(1.5, 1.7, 1.9, right - 1.4, f + 0.4, z + 8.4, 0x2f3233);
  g.box(0.1, 0.7, 1.1, right - 2.2, f + 0.9, z + 8.4, 0xe2501a, { glow: 0.8, q: -1 });
  g.cyl(0.2, 0.2, 2.6, right - 1.2, f + 2.1, z + 8.4, 0x2f3233, {}, 8);
  g.cyl(0.07, 0.07, 2.6, x - 14.8, f, back + 1.9, 0x8a6f3c, {}, 6);
  g.cyl(0.35, 0.65, 0.8, x - 14.8, f + 2.5, back + 1.9, 0xd8a05c, { glow: 0.75, q: -1 }, 12);
  g.box(1.9, 0.9, 1.7, x - 16.8, f, back + 2.6, 0x4c6a5c, { ry: 0.7 });
  g.box(1.9, 1.8, 0.5, x - 17.3, f, back + 2, 0x456154, { ry: 0.7 });
  // Der Tisch im Tisch: neun Gegenden, Berge, Ring aus Lämpchen
  const k = 23 / (TABLE.x1 - TABLE.x0), t = f + 1.45, cz = z - 1;
  for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(0.3, 1.3, 0.3, x + s * 11.2, f, cz + v * 7, 0x5e3b22);
  g.box(23.6, 0.25, 15, x, t - 0.25, cz, 0x8a5a34);
  for (const { key, bounds: b } of REGIONS) g.box((b.x1 - b.x0) * k, 0.12, (b.z1 - b.z0) * k, x + ((b.x0 + b.x1) / 2) * k, t, cz + ((b.z0 + b.z1) / 2) * k, HUE[key], { glow: 0.09, q: -1 });
  for (const [u, r] of [[-60, 0.75], [15, 1.05], [90, 0.95], [155, 0.6]] as const) g.cone(r, r * 1.5, x + u * k, t + 0.1, cz - 195 * k, 0xf0f0ec, { glow: 0.09, q: -1 }, 7);
  for (let i = 0; i < 16; i++) g.ball(0.09, x + ((i * 37) % 200 - 100) * k, t + 0.2, cz + ((i * 53) % 110 - 55) * k, 0xffb765, { glow: 2, q: -1 }, 5);
  // Und neben diesem Tisch steht wieder ein Tischchen. Darauf leuchtet etwas.
  g.box(1.7, 0.9, 2.4, x + 450 * k, f, cz + 178 * k, 0x8a6540);
  g.box(1.1, 0.22, 0.8, x + 450 * k, f + 0.9, cz + 162 * k, 0xffc98a, { glow: 1.1, q: -1 });
}

/** Kleinigkeiten auf dem Boden: Pantoffeln und Kissen vor dem Ofen, Rauten im Teppichband. */
export function floorThings(g: Geo, floor: number, stoveX: number, stoveZ: number, rug: readonly [number, number]): void {
  for (const s of [-1, 1]) g.at(stoveX - 34, 0, stoveZ + 44 + s * 5, -1.35 + s * 0.12, () => {
    g.ball(3.6, 0, floor + 1.2, 0, 0x4a5f7a, { sx: 0.95, sy: 0.34, sz: 2.1 }, 12);
    g.ball(3.7, 0, floor + 2.4, 3.4, 0x54708f, { sy: 0.7, sz: 1.15 }, 12);
    g.ball(1.1, 0, floor + 4.8, 5, 0xd9d0bd, {}, 8);
  });
  g.ball(15, stoveX - 38, floor + 3, stoveZ, 0x8a4a42, { sy: 0.26 }, 18);
  g.ball(1.3, stoveX - 38, floor + 6.8, stoveZ, 0xb79a68, { sy: 0.5 }, 8);
  const flat = new THREE.PlaneGeometry(1, 1).toNonIndexed(), [w, d] = rug, y = floor + 1.1;
  const diamond = (x: number, z: number) => { g.add(flat, x, y, z, 7, 7, 1, 0xa08655, { rx: -Math.PI / 2, rz: TAU / 8 }); g.add(flat, x, y + 0.06, z, 3.4, 3.4, 1, 0x7b2f2c, { rx: -Math.PI / 2, rz: TAU / 8 }); };
  const nx = Math.round((2 * w) / 34), nz = Math.round((2 * d) / 34);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= nx; i++) diamond(-w + (2 * w * i) / nx, s * d);
    for (let i = 1; i < nz; i++) diamond(s * w, -d + (2 * d * i) / nz);
  }
}
