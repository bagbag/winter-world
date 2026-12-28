import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';

/** Baukasten des Wetteramts: Küchengerät in Menschengröße. Winkel zählen von +z (vorn) nach +x (rechts). */

export const C = {
  span: 0xd9a766, reifen: 0xb9813f, brett: 0xa8713c, brettDunkel: 0x744a2a, zahnstocher: 0xe8cf9c, kork: 0xb98457, korkDunkel: 0x8a5c39,
  zinn: 0xaab4ba, eisen: 0x3a4147, messing: 0xd9a441, kupfer: 0xc9753f, emaille: 0xf3ead8, petrol: 0x23666c, petrolHell: 0x3a8a8c,
  rot: 0xc23b34, papier: 0xf5ecd8, tinte: 0x33475b, ballon: 0xf07a2b, ballonDunkel: 0xc9561b, schnee: 0xe6edf6, eis: 0xcfe3f2, warm: 0xffbf73, lebkuchen: 0x9a5a2c, gold: 0xffcf4a,
} as const;
/** Kein Schnee auf diesem Teil */
export const DRY: Opt = { snow: 0 };
export { DECK, R } from './masse.ts';
/** Oberkante des Reifens */
export const RAND = 5.75;
export const GRAD = Math.PI / 180;

export type P2 = readonly [number, number];
export const polar = (grad: number, r: number, y: number): V3 => [Math.sin(grad * GRAD) * r, y, Math.cos(grad * GRAD) * r];
/** Zeichnet am Kreis; dort zeigt +z nach außen. */
export const onRing = (g: Geo, grad: number, r: number, y: number, fn: () => void): void => {
  const p = polar(grad, r, y);
  g.at(p[0], p[1], p[2], grad * GRAD, fn);
};

/** Drehkörper aus (Radius, Höhe)-Punkten. Von unten nach oben zeigt er nach außen, umgekehrt nach innen. */
export function lathe(g: Geo, p: readonly P2[], seg: number, color: number, o: Opt & { from?: number; to?: number } = {}, x = 0): void {
  const a = (o.from ?? 0) * GRAD, b = (o.to ?? 360) * GRAD;
  const q = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg, a, b - a).toNonIndexed();
  g.add(q, x, 0, 0, 1, 1, 1, color, o);
  q.dispose();
}
/** Reifen mit scharfen Kanten; unten r0, oben r1 als Außenradius */
export function hoop(g: Geo, r0: number, r1: number, thick: number, y0: number, y1: number, color: number, o: Opt & { from?: number; to?: number; seg?: number; /** false lässt die Innenseite weg, wenn ein Raum mit eigenem Licht sie zeichnet */ haut?: boolean } = {}): void {
  const s = o.seg ?? 48;
  lathe(g, [[r0, y0], [r1, y1]], s, color, o);
  lathe(g, [[r1, y1], [r1 - thick, y1]], s, color, o);
  if (o.haut ?? true) lathe(g, [[r1 - thick, y1], [r0 - thick, y0]], s, color, o);
  lathe(g, [[r0 - thick, y0], [r0, y0]], s, color, o);
}

const shapeOf = (p: readonly P2[], holes: readonly (readonly P2[])[] = []): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
export const circle = (r: number, x = 0, y = 0, n = 18): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
/** Platte mit beliebigem Umriss in der xy-Ebene, Dicke nach +z */
export function slab(g: Geo, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o: Opt = {}, holes?: readonly (readonly P2[])[]): void {
  const q = new THREE.ExtrudeGeometry(shapeOf(p, holes), { depth, bevelEnabled: false, curveSegments: 1 });
  const n = q.index ? q.toNonIndexed() : q;
  g.add(n, x, y, z, 1, 1, 1, color, o);
  n.dispose();
}
export function tube(g: Geo, p: readonly V3[], r: number, seg: number, color: number, o: Opt = {}, sides = 7): void {
  const q = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))), seg, r, sides).toNonIndexed();
  g.add(q, 0, 0, 0, 1, 1, 1, color, o);
  q.dispose();
}
/** Linienzug aus dünnen Stäben */
export const line = (g: Geo, p: readonly V3[], r: number, color: number, o: Opt = DRY): void => {
  for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, r, color, o);
};

/** Bilder aus Farbflächen in der xy-Ebene; höhere Lagen liegen davor. */
export type Pen = {
  poly(p: readonly P2[], color: number, layer: number, holes?: readonly (readonly P2[])[]): void;
  disc(r: number, x: number, y: number, color: number, layer: number, n?: number): void;
  bar(a: P2, b: P2, w: number, color: number, layer: number): void;
  path(p: readonly P2[], w: number, color: number, layer: number): void;
};
export function pen(g: Geo, z: number, k = 1, o: Opt = DRY): Pen {
  const poly: Pen['poly'] = (p, color, layer, holes) => {
    const q = new THREE.ShapeGeometry(shapeOf(p, holes), 1).toNonIndexed();
    g.add(q, 0, 0, z + layer * 0.012, k, k, 1, color, o);
    q.dispose();
  };
  const bar: Pen['bar'] = (a, b, w, color, layer) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
    poly([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], color, layer);
  };
  return {
    poly, bar,
    disc: (r, x, y, color, layer, n) => poly(circle(r, x, y, n), color, layer),
    path: (p, w, color, layer) => {
      for (let i = 1; i < p.length; i++) bar(p[i - 1]!, p[i]!, w, color, layer);
      p.forEach((q, i) => { if (i) poly(circle(w / 2, q[0], q[1], 8), color, layer); });
    },
  };
}
/** Eiszapfen */
export const icicle = (g: Geo, x: number, y: number, z: number, l: number, r = 0.06): void => {
  g.cone(r, -l, x, y, z, C.eis, DRY, 5);
};
