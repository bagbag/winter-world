import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3, WindowSpot } from '../../model.ts';

/** Baukasten der Druckerei: Farben, Papierflächen und das Zeitungsblatt, das überall dasselbe ist. */

export const C = {
  druck: 0xddd3ba, druckHell: 0xeceade, tinte: 0x23201b, satz: 0x8f8877, bild: 0x5d574c,
  leinen: 0x6a3d4c, leinenDunkel: 0x4a2936, putz: 0xc9a06a, holz: 0xa06c3c, holzHell: 0xc4935a, holzDunkel: 0x5c3b25,
  blei: 0x8f989f, bleiDunkel: 0x4d565d, stahl: 0xb9c2c8, eisen: 0x2b3135, messing: 0xd9a441, gruen: 0x2f6a58, gruenDunkel: 0x1f4a3e,
  schild: 0x1b2d4b, karton: 0xb88a56, schnur: 0xcdb084, licht: 0xffc470, warm: 0xffb566, siegel: 0xa32a2a, schnee: 0xe6edf6,
} as const;
/** Fußboden über dem Gelände: So dick ist das Buch, auf dem alles steht. */
export const BODEN = 0.45;
export const DRY: Opt = { snow: 0 };
/** Werkstoffe für drinnen */
export const HOLZ: Opt = { snow: 0, stuff: 'holz' }, METALL: Opt = { snow: 0, stuff: 'metall' }, STOFF: Opt = { snow: 0, stuff: 'stoff' };
/** Aus der Halle nach +z sehend dreht `SEITE` ein Teil auf die x-Achse. */
export const SEITE = Math.PI / 2;

export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/* ------------------------------------------------------------- Flächen */
export type P2 = readonly [number, number];
/** Bedruckbare Fläche: x nach rechts, y nach unten, h darüber hinaus. */
export type Flaeche = (x: number, y: number, h: number) => V3;
/** Ebene ab der linken oberen Ecke; `right` und `down` haben Länge 1. */
export function ebene(o: V3, right: V3, down: V3): Flaeche {
  const n = [down[1] * right[2] - down[2] * right[1], down[2] * right[0] - down[0] * right[2], down[0] * right[1] - down[1] * right[0]] as const;
  return (x, y, h) => [o[0] + right[0] * x + down[0] * y + n[0] * h, o[1] + right[1] * x + down[1] * y + n[1] * h, o[2] + right[2] * x + down[2] * y + n[2] * h];
}
export const wand = (x: number, y: number, z: number, ry = 0): Flaeche => ebene([x, y, z], [Math.cos(ry), 0, -Math.sin(ry)], [0, -1, 0]);
/** Liegendes Blatt, lesbar von +z aus (ry = 0) */
export const tisch = (x: number, y: number, z: number, ry = 0): Flaeche => ebene([x, y, z], [Math.cos(ry), 0, -Math.sin(ry)], [Math.sin(ry), 0, Math.cos(ry)]);
/** Mantel einer Walze um die x-Achse, y läuft von oben nach vorn herunter. */
export const mantel = (x: number, r: number): Flaeche => (u, v, h) => [x + u, Math.cos(v / r) * (r + h), Math.sin(v / r) * (r + h)];

/** Dreiecke aus Ecken (je 9 Zahlen), Normalen aus der Fläche */
export function netz(g: Geo, p: number[], color: number, o: Opt): void {
  const n: number[] = [];
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3]! - p[i]!, uy = p[i + 4]! - p[i + 1]!, uz = p[i + 5]! - p[i + 2]!, vx = p[i + 6]! - p[i]!, vy = p[i + 7]! - p[i + 1]!, vz = p[i + 8]! - p[i + 2]!;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    for (let k = 0; k < 3; k++) n.push(x / l, y / l, z / l);
  }
  // Je Aufruf eine eigene Form: Der Sammler liest sie erst, wenn alles gezeichnet ist.
  const roh = new THREE.BufferGeometry();
  roh.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  roh.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.add(roh, 0, 0, 0, 1, 1, 1, color, o);
}
/** Abstand zweier Druckschichten */
const LAGE = 0.008;
/** Dreiecke aus (x, y)-Paaren der Fläche */
export function dreiecke(g: Geo, f: Flaeche, xy: readonly number[], color: number, layer: number, o: Opt = DRY): void {
  const p: number[] = [];
  for (let i = 0; i < xy.length; i += 6) {
    const [a, b, c, d, e, h] = [xy[i]!, xy[i + 1]!, xy[i + 2]!, xy[i + 3]!, xy[i + 4]!, xy[i + 5]!];
    // Gegen den Uhrzeigersinn, von vorn gesehen (y zeigt nach unten)
    const front = (c - a) * (h - b) - (d - b) * (e - a) < 0;
    p.push(...f(a, b, layer * LAGE), ...(front ? f(c, d, layer * LAGE) : f(e, h, layer * LAGE)), ...(front ? f(e, h, layer * LAGE) : f(c, d, layer * LAGE)));
  }
  netz(g, p, color, o);
}
/** Gefülltes Rechteck; `nx`, `ny` unterteilen es auf gewölbten Flächen. */
export function feld(g: Geo, f: Flaeche, x: number, y: number, w: number, h: number, color: number, layer: number, o: Opt & { nx?: number; ny?: number; back?: boolean } = DRY): void {
  const nx = o.nx ?? 1, ny = o.ny ?? 1, p: number[] = [], t = layer * LAGE;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const a = f(x + (w * i) / nx, y + (h * j) / ny, t), b = f(x + (w * i) / nx, y + (h * (j + 1)) / ny, t), c = f(x + (w * (i + 1)) / nx, y + (h * (j + 1)) / ny, t), d = f(x + (w * (i + 1)) / nx, y + (h * j) / ny, t);
      p.push(...a, ...b, ...c, ...a, ...c, ...d);
      if (o.back) p.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  netz(g, p, color, o);
}
export function vieleck(g: Geo, f: Flaeche, pts: readonly P2[], color: number, layer: number, o?: Opt): void {
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  dreiecke(g, f, THREE.ShapeUtils.triangulateShape(v, []).flatMap((t) => t.flatMap((i) => [v[i]!.x, v[i]!.y])), color, layer, o);
}
export const kreis = (x: number, y: number, r: number, n = 10, ry = r): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * ry]);
export function strich(g: Geo, f: Flaeche, a: P2, b: P2, w: number, color: number, layer: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
  vieleck(g, f, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], color, layer);
}
export function rahmen(g: Geo, f: Flaeche, x: number, y: number, w: number, h: number, t: number, color: number, layer: number): void {
  feld(g, f, x, y, w, t, color, layer);
  feld(g, f, x, y + h - t, w, t, color, layer);
  feld(g, f, x, y + t, t, h - 2 * t, color, layer);
  feld(g, f, x + w - t, y + t, t, h - 2 * t, color, layer);
}
/** Platte mit beliebigem Umriss in der xy-Ebene, Dicke nach +z */
export function platte(g: Geo, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o: Opt = DRY, holes: readonly (readonly P2[])[] = []): void {
  const s = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))));
  const q = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.add(q.index ? q.toNonIndexed() : q, x, y, z, 1, 1, 1, color, o);
  q.dispose();
}
/** Walze um die x-Achse, Mitte im Ursprung von (y, z) */
export const walze = (g: Geo, r: number, l: number, x: number, y: number, z: number, color: number, o: Opt = DRY, seg = 20): void => void g.cyl(r, r, l, x, y - l / 2, z, color, { ...o, rz: SEITE }, seg);
