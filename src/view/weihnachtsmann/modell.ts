/** Schlitten, Sack und die vier Hirsche aus Lebkuchen. Bug und Nasen zeigen nach +z, unten ist y = 0. */
import * as THREE from 'three';
import { sleigh } from '../../regions/stadt/bauhof/index.ts';
import type { Geo } from '../geo.ts';

type Draw = (g: Geo) => void;
const KUCHEN = 0x9a5a2c, KRUSTE = 0x87502a, SCHOKO = 0x3f2414, GUSS = 0xfaf4ea, MESSING = 0xd8a94a;
/** Schein der Laterne am Bug; ohne ihn wäre das Gespann über den Dächern ein schwarzer Schatten. */
const SCHEIN = -0.32;
/** Rücken an Rücken ausgestochen: so dick ist ein Hirsch */
const DICK = 0.17;

/** Umriss in der Seitenansicht, Schwanz bis Schnauze und unten zurück */
const LEIB: readonly (readonly [number, number])[] = [
  [-0.5, 0.5], [-0.55, 0.66], [-0.64, 0.82], [-0.5, 0.83], [-0.28, 0.8], [0, 0.78], [0.2, 0.86], [0.29, 1.05], [0.29, 1.2], [0.36, 1.3], [0.48, 1.3], [0.62, 1.2], [0.75, 1.13], [0.76, 1.04], [0.66, 0.99], [0.52, 0.97], [0.47, 0.82], [0.45, 0.64], [0.34, 0.5], [0.05, 0.46], [-0.28, 0.46],
];
const BEIN: readonly (readonly [number, number])[] = [[-0.09, 0.16], [-0.08, -0.06], [-0.055, -0.3], [-0.075, -0.5], [0, -0.53], [0.075, -0.5], [0.055, -0.3], [0.09, -0.06], [0.1, 0.16], [0, 0.2]];
/** Ausgestochen und gebacken: Umriss mit weicher Kante, dick um die Mitte */
function gebäck(rand: readonly (readonly [number, number])[], dick: number, runden: number): THREE.BufferGeometry {
  const s = new THREE.Shape(new THREE.CatmullRomCurve3(rand.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5).getPoints(runden).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)));
  const weich = 0.035, g = new THREE.ExtrudeGeometry(s, { depth: dick - weich * 2, bevelThickness: weich, bevelSize: weich * 0.8, bevelOffset: -weich * 0.8, bevelSegments: 1 });
  return g.translate(0, 0, weich - dick / 2).rotateY(-Math.PI / 2);
}
const guss = (g: Geo, x: number, p: readonly (readonly [number, number])[], r = 0.017): void => {
  for (let i = 1; i < p.length; i++) g.beam([x, p[i - 1]![1], p[i - 1]![0]], [x, p[i]![1], p[i]![0]], r, GUSS);
  for (const [z, y] of p) g.ball(r * 1.02, x, y, z, GUSS, {}, 4);
};
const welle = (von: number, bis: number, y: number, hoch: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [von + ((bis - von) * i) / n, y + (i % 2 ? hoch : 0)]);

/** Leib mit Kopf, Zuckerguss und Geschirr. Die Beine hängen als `lauf` darunter. */
export const hirsch: Draw = (g) => {
  g.glow = SCHEIN;
  g.add(gebäck(LEIB, DICK, 36), 0, 0, 0, 1, 1, 1, KUCHEN);
  for (const s of [-1, 1]) {
    const x = (s * DICK) / 2;
    guss(g, x, welle(-0.46, -0.16, 0.72, -0.07, 4));
    guss(g, x, [[0.36, 1.2], [0.33, 1.06], [0.38, 0.94], [0.36, 0.84]]);
    for (const [z, y, c] of [[-0.3, 0.55, 0xc8352b], [-0.08, 0.57, 0x3f7a4c]] as const) g.ball(0.034, x, y, z, c, { sx: 0.6 }, 7);
    g.ball(0.032, x, 1.18, 0.5, GUSS, { sx: 0.5 }, 7);
    g.ball(0.017, x + s * 0.012, 1.18, 0.507, 0x2a1c14, { sx: 0.7 }, 6);
    guss(g, x, [[0.56, 1.05], [0.62, 1.035], [0.69, 1.05]], 0.011);
    g.ball(0.05, s * 0.12, 1.27, 0.32, KRUSTE, { sx: 1.7, sy: 0.6, rz: s * 0.5 }, 7);
    // Geweih aus Spritzguss
    g.beam([s * 0.05, 1.28, 0.38], [s * 0.17, 1.47, 0.3], 0.026, GUSS);
    g.beam([s * 0.17, 1.47, 0.3], [s * 0.21, 1.7, 0.34], 0.023, GUSS);
    g.beam([s * 0.15, 1.44, 0.31], [s * 0.18, 1.56, 0.47], 0.021, GUSS);
    g.beam([s * 0.19, 1.58, 0.32], [s * 0.32, 1.68, 0.27], 0.02, GUSS);
    for (const [px, y, z] of [[0.17, 1.47, 0.3], [0.21, 1.7, 0.34], [0.18, 1.56, 0.47], [0.32, 1.68, 0.27]] as const) g.ball(0.027, s * px, y, z, GUSS, {}, 6);
  }
  g.ball(0.055, 0, 1.12, 0.78, SCHOKO, {}, 7);
  // Halsband mit Glöckchen und Bauchgurt
  g.box(DICK + 0.05, 0.05, 0.3, 0, 0.85, 0.35, 0xb5342f, { rx: -0.25 });
  g.ball(0.045, 0, 0.8, 0.52, MESSING, { stuff: 'metall' }, 8);
  g.box(DICK + 0.026, 0.375, 0.06, 0, 0.44, 0.12, 0xb5342f);
};
/** Ein Bein; Ursprung ist die Hüfte. */
export const lauf: Draw = (g) => {
  g.glow = SCHEIN;
  g.add(gebäck(BEIN, 0.085, 14), 0, 0, 0, 1, 1, 1, KRUSTE);
  g.box(0.1, 0.075, 0.15, 0, -0.545, 0.005, GUSS);
};
export const HÜFTEN = [[0.1, 0.55, 0.3], [-0.1, 0.55, 0.3], [0.1, 0.55, -0.38], [-0.1, 0.55, -0.38]] as const;

/** Der rote Schlitten aus dem Bauhof mit Laterne am Bug */
export const schlitten: Draw = (g) => {
  g.glow = SCHEIN;
  sleigh(g);
  g.beam([0.3, 0.98, 0.9], [0.3, 1.3, 1.08], 0.018, MESSING, { stuff: 'metall' });
  g.beam([0.3, 1.3, 1.08], [0.3, 1.27, 1.2], 0.018, MESSING, { stuff: 'metall' });
  g.cone(0.085, 0.07, 0.3, 1.18, 1.2, MESSING, { stuff: 'metall' }, 8);
  g.cyl(0.06, 0.06, 0.13, 0.3, 1.05, 1.2, 0xffd98a, { glow: -4 }, 8);
  g.cyl(0.075, 0.075, 0.025, 0.3, 1.025, 1.2, MESSING, { stuff: 'metall' }, 8);
};
/** Prall gefüllter Sack, mit einem Flicken */
export const sack: Draw = (g) => {
  g.glow = SCHEIN;
  g.ball(0.42, 0, 0.34, 0, 0x8a6a42, { sy: 0.88, sz: 0.85, stuff: 'stoff' }, 12);
  g.cone(0.27, 0.42, 0, 0.56, 0, 0x8a6a42, { stuff: 'stoff' }, 10);
  g.torus(0.13, 0.03, 0, 0.78, 0, 0xb5342f, { rx: Math.PI / 2 });
  for (let i = 0; i < 7; i++) g.ball(0.07, Math.cos(i * 0.9) * 0.1, 0.87, Math.sin(i * 0.9) * 0.1, 0x9a784c, { sy: 1.3, stuff: 'stoff' }, 6);
  g.box(0.16, 0.15, 0.03, 0.12, 0.3, 0.335, 0x3f7a4c, { ry: 0.3, rz: 0.15 });
};
/** Darauf wartet neben der Rampe, was er abends mitnimmt. */
export const palette: Draw = (g) => {
  for (const z of [-0.36, 0, 0.36]) g.box(3.3, 0.05, 0.24, 0, 0.075, z, 0xa87a48, { stuff: 'holz' });
  for (const x of [-1.4, 0, 1.4]) g.box(0.12, 0.075, 1, x, 0, 0, 0x7a5230, { stuff: 'holz' });
  // Ein Fähnchen in Rot, damit niemand sie in den Zug lädt
  g.beam([1.72, 0, -0.45], [1.72, 1.5, -0.45], 0.025, 0x7a5230);
  g.box(0.5, 0.32, 0.025, 1.45, 1.14, -0.45, 0xb8281f, { stuff: 'stoff' });
  g.box(0.51, 0.06, 0.03, 1.45, 1.27, -0.45, GUSS, { stuff: 'stoff' });
};
