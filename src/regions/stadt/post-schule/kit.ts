import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { slabShape } from '../../../view/houses/shapes.ts';
import type { Draw } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';

/** Gemeinsames von Post und Schule: Farben, Platten, Glas, Lampen, gemalte Wünsche. */
export const C = {
  gelb: 0xe0b23a, blau: 0x2f4a6a, creme: 0xf1e7cf, weiss: 0xf6f1e6, papier: 0xf5ecd8, himmel: 0x3f78b8, rot: 0xc8302a, gruen: 0x3f8a5a, orange: 0xe8842a, lila: 0x7a5a9a,
  holz: 0xb98650, holzDunkel: 0x6b452b, diele: 0xa3764a, eisen: 0x2b2f33, messing: 0xd0a23e, stein: 0x8d877f, schnee: 0xe6edf6, tafel: 0x2c3f36, dunkel: 0x1d1b1a, haut: 0xe3b48f, birne: 0xffd9a0, gummi: 0x2b2b2f,
} as const;
export const HOLZ: Opt = { stuff: 'holz', snow: 0.4 }, BRETT: Opt = { stuff: 'bretter', snow: 0 }, METALL: Opt = { stuff: 'metall', snow: 0.3 }, STEIN: Opt = { stuff: 'stein', snow: 0.8 }, STOFF: Opt = { stuff: 'stoff', snow: 0 }, WEISS: Opt = { stuff: 'schnee' };
/** Drinnen: ohne Schnee */
export const INNEN: Opt = { stuff: 'holz', snow: 0 }, KAHL: Opt = { snow: 0 };
export const times = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) f(i); };
/** Wiederholbares Streuen, 0…1 */
export const streu = (n: number): number => {
  const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};
export const still = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const;

const FLACH = new THREE.PlaneGeometry(1, 1).toNonIndexed(), SCHEIBE = new THREE.CircleGeometry(1, 14).toNonIndexed();
/** Aufgemaltes nach +z; y ist die Mitte. */
export const fleck = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o: Opt = KAHL): void => void g.add(FLACH, x, y, z, w, h, 1, color, o);
export const punkt = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = KAHL): void => void g.add(SCHEIBE, x, y, z, r, r, 1, color, o);

/** Waagerechte Platte über einem Vieleck aus (x, z), von oben gesehen im Uhrzeigersinn. y ist die Unterkante. */
export function platte(g: Geo, ecken: readonly (readonly [x: number, z: number])[], y: number, dicke: number, color: number, o?: Opt): void {
  g.add(slabShape(ecken.map(([x, z]) => [x, -z] as const).reverse(), dicke, true), 0, y, 0, 1, 1, 1, color, { rx: -Math.PI / 2, ...o });
}
/** Hängelampe aus Emaille an einer Schnur bis `oben`; y ist die Unterkante. */
export function lampe(g: Geo, x: number, y: number, z: number, oben: number, color: number): void {
  g.beam([x, y + 0.13, z], [x, oben, z], 0.01, C.dunkel, KAHL);
  g.cyl(0.045, 0.17, 0.13, x, y, z, color, { stuff: 'metall', snow: 0 }, 16);
  g.ball(0.07, x, y, z, C.birne, { glow: 3.6, snow: 0 }, 10);
}
/** Glasscheibe w × h, Mitte bei x, y, z */
export type Scheibe = { readonly w: number; readonly h: number; readonly at: V3; readonly ry: number };

/** Was Kinder sich wünschen, als Bild auf dem Zettel: Ball, Bär, Auto, Kreisel. */
export function wunsch(g: Geo, art: number, s: number, z = 0.002): void {
  const o = KAHL;
  if (art === 0) punkt(g, 0.36 * s, 0, 0, z, C.rot), fleck(g, 0.7 * s, 0.13 * s, 0, 0, z * 1.6, C.weiss);
  else if (art === 1) {
    punkt(g, 0.32 * s, 0, -0.03 * s, z, 0x8a5a34);
    for (const k of [-1, 1]) punkt(g, 0.13 * s, k * 0.25 * s, 0.25 * s, z, 0x8a5a34), punkt(g, 0.045 * s, k * 0.12 * s, 0.04 * s, z * 1.6, C.dunkel);
    punkt(g, 0.12 * s, 0, -0.12 * s, z * 1.6, 0xe0bf90);
  } else if (art === 2) {
    fleck(g, 0.8 * s, 0.24 * s, 0, -0.04 * s, z, C.himmel), fleck(g, 0.4 * s, 0.22 * s, -0.04 * s, 0.17 * s, z, C.himmel);
    for (const k of [-1, 1]) punkt(g, 0.12 * s, k * 0.23 * s, -0.17 * s, z * 1.6, C.dunkel);
  } else {
    fleck(g, 0.46 * s, 0.46 * s, 0, 0, z, C.gruen, { ...o, rz: Math.PI / 4 }), fleck(g, 0.62 * s, 0.11 * s, 0, 0, z * 1.6, C.messing), fleck(g, 0.07 * s, 0.26 * s, 0, 0.4 * s, z, C.holzDunkel);
  }
}
const FARBEN = [C.papier, C.weiss, C.himmel, C.papier, 0xf0c9a0, C.weiss, 0xe9d9e4] as const;
/** Ein Wunschzettel, liegend in der xz-Ebene. `n` bestimmt Farbe und Bild. */
export function zettel(g: Geo, x: number, y: number, z: number, n: number, o: Opt = {}, bild = false): void {
  g.box(0.19, 0.008, 0.14, x, y, z, FARBEN[n % FARBEN.length]!, { snow: 0, ...o });
  if (bild) punkt(g, 0.035, x, y + 0.02, z, [C.rot, C.gruen, C.himmel, C.orange][n % 4]!, { snow: 0, ry: o.ry ?? 0, rx: (o.rx ?? 0) - Math.PI / 2 });
}
/** Haufen aus `n` Zetteln auf einer flachen Kuppe */
export function haufen(g: Geo, x: number, z: number, rx: number, rz: number, h: number, n: number, saat: number, y = 0): void {
  times(n, (i) => {
    const a = i * 2.399, r = Math.sqrt((i + 0.5) / n), k = streu(i + saat), hoch = h * (1 - r * r);
    zettel(g, x + Math.cos(a) * r * rx, y + hoch + k * 0.025, z + Math.sin(a) * r * rz, Math.floor(k * 97), { ry: k * 6.3, rx: Math.sin(a) * r * h * 0.8 / rz + (streu(i + saat + 9) - 0.5) * 0.7, rz: -Math.cos(a) * r * h * 0.8 / rx + (streu(i + saat + 5) - 0.5) * 0.7 }, i % 3 === 0);
  });
}
/** Sack Post, stehend; y ist die Unterkante. */
export function sack(g: Geo, x: number, y: number, z: number, s: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    g.ball(0.24, 0, 0.2, 0, 0xc7ab7c, { ...STOFF, snow: 0.3, sy: 1.1, sz: 0.85 }, 12);
    g.cyl(0.16, 0.1, 0.12, 0, 0.4, 0, 0xc7ab7c, STOFF, 12);
    g.torus(0.105, 0.018, 0, 0.42, 0, C.rot, { snow: 0, rx: Math.PI / 2 });
    times(5, (i) => zettel(g, (i - 2) * 0.045, 0.53, 0.02 * (i % 2), i * 3 + 1, { rx: Math.PI / 2, rz: (i - 2) * 0.25, ry: 0.2 * i }));
  }, s);
}

/** Alles in diesem Bauwerk hängt am Stromviertel `q` statt an dem des Grundstücks. */
export const amNetz = (q: number, draw: Draw): Draw => (g) => {
  const alt = g.q;
  g.q = q;
  draw(g);
  g.q = alt;
};
export const imViertel = <S>(m: Model<S>, q: number): Model<S> => ({ ...m, base: amNetz(q, m.base), detail: amNetz(q, m.detail), parts: m.parts.map((p) => ({ ...p, draw: amNetz(q, p.draw) })) });
