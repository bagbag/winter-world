import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3, WindowSpot } from '../../model.ts';
import { SOHLENFORM } from './haltungen.ts';

/** Helfer und Farben der Katzenwarte. */
export const C = {
  kork: 0xc99a66, korkDunkel: 0x9a6d42, stahl: 0xb4bdc4, eisen: 0x343a40, messing: 0xd9a441, kupfer: 0xc8743c, platine: 0x1f5a44, platineHell: 0x2f7a5a,
  creme: 0xf3e9d3, papier: 0xf5ecd8, schwarz: 0x1d2226, schnee: 0xe6edf6, warm: 0xffbf73, rot: 0xc8302a, blau: 0x3f78b8, holz: 0x8a5a34, holzDunkel: 0x573622, fell: 0xcf8a4e, rosa: 0xe09a8e,
} as const;
export const DRY: Opt = { snow: 0 };
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

export type P2 = readonly [number, number];
export const kreis = (r: number, x = 0, y = 0, n = 18, ry = r): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * ry]);
const form = (p: readonly P2[], löcher: readonly (readonly P2[])[] = []): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...löcher.map((l) => new THREE.Path(l.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
const roh = (g: THREE.BufferGeometry): THREE.BufferGeometry => (g.index ? g.toNonIndexed() : g);
/** Liegende Platte aus einem Umriss (x, z) mit Löchern; y ist die Unterkante. */
export function platte(g: Geo, p: readonly P2[], h: number, x: number, y: number, z: number, farbe: number, o: Opt = {}, löcher?: readonly (readonly P2[])[]): void {
  // Drehung um x legt die Zeichenebene hin; der Umriss wird dafür gespiegelt
  const flip = (q: readonly P2[]): P2[] => q.map(([a, b]) => [a, -b]);
  g.add(roh(new THREE.ExtrudeGeometry(form(flip(p), löcher?.map(flip)), { depth: h, bevelEnabled: false, curveSegments: 1 })), x, y, z, 1, 1, 1, farbe, { ...o, rx: -Math.PI / 2 });
}
/** Stehendes flaches Bild in der xy-Ebene, Schauseite +z */
export function bild(g: Geo, p: readonly P2[], x: number, y: number, z: number, farbe: number, o: Opt = {}, k = 1): void {
  g.add(roh(new THREE.ShapeGeometry(form(p), 1)), x, y, z, k, k, 1, farbe, { snow: 0, ...o });
}
/** Drehkörper aus (Radius, Höhe), von unten nach oben */
export const dreh = (p: readonly P2[], n: number): THREE.BufferGeometry => roh(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n));
/** Linienzug aus Balken */
export function zug(g: Geo, p: readonly V3[], r: number, farbe: number, o: Opt = DRY): void {
  for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, r, farbe, o);
}

/* ---------------------------------------------------------------- Pfote */
/** Ballen und vier Zehen, Zehen nach +y. Gesamtbreite etwa 2,9. */
export const PFOTE = { ballen: kreis(SOHLENFORM.ballen[2], SOHLENFORM.ballen[0], SOHLENFORM.ballen[1], 22, SOHLENFORM.ballen[3]), zehen: SOHLENFORM.zehen as readonly P2[], zeh: SOHLENFORM.zeh } as const;
export function pfötchen(g: Geo, x: number, y: number, z: number, k: number, farbe: number, o: Opt = {}): void {
  bild(g, PFOTE.ballen, x, y, z, farbe, o, k);
  for (const [a, b] of PFOTE.zehen) bild(g, kreis(PFOTE.zeh, a, b, 10), x, y, z, farbe, o, k);
}
/** Leuchtdiode auf zwei Drähten: die Laterne dieser Gegend */
export function leuchtdiode(g: Geo, x: number, z: number, h: number, farbe: number, k = 1, glow = 1.5): void {
  for (const s of [-0.11, 0.11]) g.cyl(0.035 * k, 0.035 * k, h - s, x + s * k, 0, z, C.stahl, DRY, 5);
  g.cyl(0.34 * k, 0.34 * k, 0.1 * k, x, h, z, farbe, { snow: 0, glow: glow * 0.4 }, 14);
  g.add(dreh([[0.27, 0], [0.27, 0.42], [0.21, 0.6], [0.1, 0.69], [0, 0.71]], 12), x, h + 0.1 * k, z, k, k, k, farbe, { snow: 0.25, glow });
}
/** Widerstand als Sitzbank: Keramikkörper mit Farbringen auf gebogenen Drähten. Länge entlang x. */
export function widerstandsbank(g: Geo, x: number, z: number, ry: number, ringe: readonly number[]): void {
  g.at(x, 0, z, ry, () => {
    const o = { rz: Math.PI / 2, snow: 0.3, sz: 1.25 };
    g.add(dreh([[0, -0.95], [0.2, -0.95], [0.27, -0.84], [0.27, -0.6], [0.22, -0.5], [0.22, 0.5], [0.27, 0.6], [0.27, 0.84], [0.2, 0.95], [0, 0.95]], 12), 0, 0.42, 0, 1, 1, 1, 0xdcc6a0, o);
    ringe.forEach((c, i) => g.cyl(0.235, 0.235, 0.12, -0.33 + i * 0.22, 0.36, 0, c, o, 12));
    for (const s of [-1, 1]) zug(g, [[s * 0.9, 0.42, 0], [s * 1.12, 0.42, 0], [s * 1.18, 0.34, 0], [s * 1.18, 0, 0]], 0.035, C.stahl);
  });
}
/** Kronkorken mit Zacken, offen nach oben. */
export function kronkorken(g: Geo, r: number, h: number, x: number, y: number, z: number, außen: number, innen: number): void {
  const n = 21, wand = (r0: number, r1: number, y0: number, y1: number, welle: number, c: number, um: boolean) => {
    const v: number[] = [], p = (i: number, a: number, yy: number, w: number): V3 => {
      const q = (i / (n * 4)) * TAU, rr = a + Math.cos(q * n) * w;
      return [Math.cos(q) * rr, yy, Math.sin(q) * rr];
    };
    for (let i = 0; i < n * 4; i++) {
      const a = p(i, r0, y0, 0), b = p(i + 1, r0, y0, 0), d = p(i, r1, y1, welle), e = p(i + 1, r1, y1, welle);
      v.push(...(um ? [a, b, d, b, e, d] : [a, d, b, b, d, e]).flat());
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    q.computeVertexNormals();
    g.add(q, x, y, z, 1, 1, 1, c, { snow: 0.2 });
  };
  g.cyl(r * 0.86, r * 0.8, 0.12, x, y - 0.06, z, außen, DRY, 32);
  g.cyl(r * 0.8, r * 0.8, 0.05, x, y + 0.06, z, innen, { snow: 0.25 }, 32);
  wand(r * 0.86, r, y * 0, h, r * 0.045, außen, false);
  wand(r * 0.83, r * 0.965, 0.05, h, r * 0.045, innen, true);
}
