import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { LAKE, lakeDist } from '../../../world/layout.ts';
import type { Model, V3 } from '../../model.ts';

/** Farben und Bausteine des Sees. */
export const HUE = {
  brett: 0xa06b3c, brettHell: 0xbd8850, brettAlt: 0x86603f, balken: 0x553723, dunkel: 0x2a1d16, birke: 0xd9d2c4, stahl: 0xb4bfc8, eisen: 0x343c42,
  messing: 0xd6a043, rot: 0xb5352d, creme: 0xf1e6cd, tanne: 0x2f5d49, nacht: 0x27465f, schnee: 0xe4ebf5, leine: 0xc9b083, warm: 0xffc074, plane: 0x6d7f4c, filz: 0x5b4a5f,
} as const;
export const WARM = 0xffb45e;
/** Ohne Schneeauflage */
export const DRY: Opt = { snow: 0 };
/** Sitzhöhe, zu der die Haltung `sitz` der Figuren passt */
export const SEAT = 0.34;

export const model = <S = unknown>(m: Partial<Model<S>> & Pick<Model<S>, 'name' | 'area' | 'base' | 'detail'>): Model<S> => ({ parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [], ...m });

/** Fläche über (u, v) in 0…1, Schauseite ist u × v. `both` zeichnet auch die Rückseite. */
export function sheet(g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, color: number, o: Opt & { both?: boolean; flip?: boolean } = {}): void {
  const pos: number[] = [], idx: number[] = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * row + i, q = [a, a + 1, a + row + 1, a, a + row + 1, a + row];
      idx.push(...(o.flip ? q.reverse() : q));
    }
  const draw = (list: number[]): void => {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setIndex(list);
    b.computeVertexNormals();
    g.add(b.toNonIndexed(), 0, 0, 0, 1, 1, 1, color, o);
    b.dispose();
  };
  draw(idx);
  if (o.both) draw(idx.slice().reverse());
}

export type P2 = readonly [number, number];
/** Platte mit beliebigem Umriss in der xy-Ebene, Dicke mittig um z = 0 */
export function slab(g: Geo, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o: Opt & { bevel?: number } = {}): void {
  const b = o.bevel ?? 0;
  const e = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, c]) => new THREE.Vector2(a, c))), { depth: depth - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 });
  e.translate(0, 0, b - depth / 2);
  g.add(e.index ? e.toNonIndexed() : e, x, y, z, 1, 1, 1, color, o);
  e.dispose();
}
/** Drehkörper aus (Radius, Höhe), außen von unten nach oben */
export function turn(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o: Opt = {}, seg = 12): void {
  const l = new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  g.add(l.toNonIndexed(), x, y, z, 1, 1, 1, color, o);
  l.dispose();
}

const drop = new THREE.LatheGeometry([[0, -1.25], [0.78, -0.72], [0.9, 0.05], [0.4, 0.95]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed();
/** Glühbirne, 30 Dreiecke; `y` ist die Mitte */
export const bulb = (g: Geo, x: number, y: number, z: number, r: number, color: number, glow = 3.6): void => void g.add(drop, x, y, z, r, r, r, color, { glow, snow: 0 });
const ico = new THREE.IcosahedronGeometry(1, 0);
/** Schneebrocken aus zwanzig Dreiecken */
export const clod = (g: Geo, x: number, y: number, z: number, r: number, turn: number): void => void g.add(ico, x, y, z, r, r * 0.75, r * 0.85, HUE.schnee, { ry: turn, rx: turn * 1.7, rz: turn * 0.6 });
const tri = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true).rotateX(Math.PI / 2).toNonIndexed();
/** Dünne Leine, sechs Dreiecke je Stück */
export function line(g: Geo, p: readonly V3[], r: number, color: number, o: Opt = DRY): void {
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
    if (l > 1e-5) g.add(tri, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
  }
}
/** Durchhängende Leine als Punktfolge */
export const sag = (a: V3, b: V3, drop: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const; });

/** Schneekissen: flach unten, rund oben */
export const pillow = (g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, o: Opt = {}): void => void g.ball(1, x, y, z, HUE.schnee, { snow: 1, ...o, sx: w / 2, sy: h, sz: d / 2 }, 10);

/** Schlittschuh, Spitze nach +z, Kufe bei y = 0, Länge etwa 0,34 */
export function skate(g: Geo, x: number, y: number, z: number, ry: number, color: number, k = 1, fine = true): void {
  g.at(x, y, z, ry, () => {
    g.box(0.018, 0.03, 0.36, 0, 0, 0.01, HUE.stahl, DRY);
    for (const s of [-0.1, 0.1]) g.box(0.03, 0.05, 0.05, 0, 0.03, s, HUE.stahl, DRY);
    g.box(0.1, 0.025, 0.31, 0, 0.075, 0.01, HUE.dunkel, DRY);
    g.box(0.1, 0.09, 0.2, 0, 0.1, 0.05, color, DRY);
    g.box(0.105, 0.21, 0.14, 0, 0.1, -0.07, color, DRY);
    if (!fine) return;
    g.box(0.115, 0.045, 0.15, 0, 0.29, -0.07, HUE.creme, DRY);
    for (let i = 0; i < 3; i++) g.box(0.07, 0.012, 0.012, 0, 0.2 + i * 0.03, 0.006, HUE.creme, DRY);
    for (const s of [-1, 1]) g.beam([0, 0.19, 0.06], [s * 0.07, 0.17, 0.12], 0.007, HUE.creme, DRY);
  }, k);
}
const loop = new THREE.TorusGeometry(1, 0.3, 4, 9).toNonIndexed();
/** Kleiner Ring, Henkel oder Bügel: 72 statt der 216 Dreiecke von `Geo.torus` */
export const ring = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = DRY): void => void g.add(loop, x, y, z, r, r, r, color, o);
/** Dampfender Becher */
export function mug(g: Geo, x: number, y: number, z: number, color: number, full = true): void {
  g.cyl(0.06, 0.05, 0.12, x, y, z, color, DRY, 8);
  if (full) g.cyl(0.05, 0.05, 0.006, x, y + 0.118, z, 0x4a2716, DRY, 8);
  ring(g, 0.032, x + 0.068, y + 0.06, z, color);
}
/** Sturmlaterne, Bügel oben, Höhe 0,36 */
export function lantern(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.at(x, y, z, 0.3, () => {
    g.cyl(0.1, 0.12, 0.06, 0, 0, 0, HUE.eisen, DRY, 8);
    g.cyl(0.07, 0.07, 0.17, 0, 0.06, 0, WARM, { snow: 0, glow: 3.4 }, 8);
    g.cone(0.12, 0.09, 0, 0.23, 0, HUE.eisen, {}, 8);
    for (let i = 0; i < 4; i++) g.box(0.012, 0.18, 0.012, Math.cos(i * 1.571) * 0.085, 0.06, Math.sin(i * 1.571) * 0.085, HUE.eisen, DRY);
    line(g, sag([-0.1, 0.26, 0], [0.1, 0.26, 0], -0.12, 5), 0.008, HUE.eisen);
  }, k);
}

/** Uferpunkt unter dem Winkel a (0 = Osten, wächst nach Süden), k = Wert von lakeDist; relativ zur Seemitte */
export function shoreAt(a: number, k = 1): P2 {
  const c = Math.cos(a) * LAKE.rx, s = Math.sin(a) * LAKE.rz;
  let r = 0.75;
  while (r < 1.35 && lakeDist(LAKE.x + c * r, LAKE.z + s * r) < k) r += 0.004;
  return [c * r, s * r];
}
