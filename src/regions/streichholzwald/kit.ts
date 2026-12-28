import * as THREE from 'three';
import type { Person } from '../../sim/people.ts';
import type { Geo, Opt } from '../../view/geo.ts';
import { WARE, type V3, type WindowSpot } from '../model.ts';

/** Gemeinsames Baukastenwissen der Region: Farben, Fenster, Streichholz, Bildtafeln. */

export { WARE, setPose } from '../model.ts';
export type { Model, Part, Pose, V3 } from '../model.ts';

export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/* -------------------------------------------------------------- Farben */
export const C = {
  span: 0xe0b976, spanDunkel: 0xb98a4c, kopf: 0xc4261c, kopfDunkel: 0x8f1d18,
  brett: 0xa8713c, brettDunkel: 0x744a2a, balken: 0x5a3b26, dunkel: 0x1c1512,
  stahl: 0xb9c2c8, eisen: 0x343a40, messing: 0xd9a441, stein: 0x7f7a74, schnee: 0xe6edf6, eis: 0xa9d6ea, papier: 0xf5ecd8, warm: 0xffbf73,
} as const;
/** Nichts auf diesem Teil: kein Schnee */
export const DRY: Opt = { snow: 0 };

/* ----------------------------------------------------------- Streichholz */
/** Vierkantholz von a nach b, Kopf bei b. */
export function matchstick(g: Geo, a: V3, b: V3, w: number, o: Opt & { color?: number; head?: number | null; fine?: number } = {}): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  const turn: Opt = { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) };
  g.box(w, w, l, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - w / 2, (a[2] + b[2]) / 2, o.color ?? C.span, turn);
  if (o.head !== null) g.ball(w * 0.8, b[0], b[1], b[2], o.head ?? C.kopf, { ...turn, sz: 1.4, snow: Math.min(o.snow ?? 0.2, 0.2) }, o.fine ?? 7);
}

/** Setzt ein bewegtes Teil in die Hände von jemandem, der etwas trägt (`carry`). Ohne ihn verschwindet es. */
export function inHänden(o: THREE.Object3D, p: Person | null): void {
  o.visible = !!p && p.carry && p.alpha > 0.5;
  if (!o.visible) return;
  const s = p!.size;
  o.position.set(p!.x + Math.sin(p!.heading) * 0.4 * s, p!.y + 0.52 * s, p!.z + Math.cos(p!.heading) * 0.4 * s);
  o.rotation.y = p!.heading;
}

/* --------------------------------------------------------------- Flächen */
export type P2 = readonly [number, number];
export const mirror = (p: readonly P2[]): P2[] => p.map(([x, y]) => [-x, y]);
const shapeOf = (p: readonly P2[], holes: readonly (readonly P2[])[] = []): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
export const circle = (r: number, x = 0, y = 0, n = 20): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
/** Platte mit beliebigem Umriss in der xy-Ebene, Dicke nach +z */
export function slab(p: readonly P2[], depth: number, holes?: readonly (readonly P2[])[]): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapeOf(p, holes), { depth, bevelEnabled: false, curveSegments: 1 });
  return g.index ? g.toNonIndexed() : g;
}
/** Drehkörper aus (Radius, Höhe)-Punkten, von unten nach oben */
export function lathe(p: readonly P2[], seg: number): THREE.BufferGeometry {
  return new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg).toNonIndexed();
}

/** Zeichnet Bilder aus Farbflächen: stehend (xy) oder liegend (Oben zeigt nach −z). Höhere Lagen liegen davor. */
export type Pen = {
  poly(p: readonly P2[], color: number, layer: number, holes?: readonly (readonly P2[])[]): void;
  disc(r: number, x: number, y: number, color: number, layer: number, n?: number): void;
  ring(r: number, inner: number, x: number, y: number, color: number, layer: number): void;
  bar(a: P2, b: P2, w: number, color: number, layer: number): void;
};
export function pen(g: Geo, o: Opt & { lying?: boolean; step?: number; scale?: number } = {}): Pen {
  const step = o.step ?? 0.012, k = o.scale ?? 1;
  const poly: Pen['poly'] = (p, color, layer, holes) => {
    const q = new THREE.ShapeGeometry(shapeOf(p, holes), 1).toNonIndexed();
    if (o.lying) g.add(q, 0, layer * step, 0, k, k, 1, color, { ...o, rx: -Math.PI / 2 });
    else g.add(q, 0, 0, layer * step, k, k, 1, color, o);
    q.dispose();
  };
  return {
    poly,
    disc: (r, x, y, color, layer, n) => poly(circle(r, x, y, n), color, layer),
    ring: (r, inner, x, y, color, layer) => poly(circle(r, x, y, 24), color, layer, [circle(inner, x, y, 24)]),
    bar: (a, b, w, color, layer) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
      poly([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], color, layer);
    },
  };
}

/** Der rote Faden: ein Endchen Nähgarn mit Papierschild. Das Wort selbst zeigt später die Oberfläche. */
export function threadEnd(g: Geo, x: number, y: number, z: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    const p: V3[] = [[0, 0, 0], [0.1, -0.14, 0.05], [0.04, -0.3, 0.1], [0.12, -0.42, 0.09]];
    for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.018, WARE.band, DRY);
    g.box(0.24, 0.3, 0.012, 0.12, -0.72, 0.09, C.papier, { snow: 0, rz: 0.12 });
    g.box(0.15, 0.03, 0.02, 0.12, -0.56, 0.09, 0x35506b, { snow: 0, rz: 0.12 });
  });
}
