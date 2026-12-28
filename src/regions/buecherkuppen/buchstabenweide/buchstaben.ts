import * as THREE from 'three';
import type { Draw } from '../../contract.ts';
import { EINBAND, einmal } from '../buecher.ts';
import type { Tier } from './herde.ts';
import { GROSS } from './masse.ts';

/* Bauklötze: jeder Buchstabe aus einem Stück, Kanten gebrochen, Ursprung in der Mitte. Umrisse im Einheitskasten von links unten. */
type P2 = readonly [number, number];
const kreis = (x: number, y: number, r: number, n = 18, ry = r): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * ry]);
/** Linienzug als Fläche der Breite `b` */
function zug(l: readonly P2[], b: number): P2[] {
  const seite = (s: number) => l.map(([x, y], i): P2 => {
    const p = l[Math.max(0, i - 1)]!, q = l[Math.min(l.length - 1, i + 1)]!, dx = q[0] - p[0], dy = q[1] - p[1], k = Math.hypot(dx, dy);
    return [x - (dy / k) * s * (b / 2), y + (dx / k) * s * (b / 2)];
  });
  return [...seite(1), ...seite(-1).reverse()];
}
type Form = { readonly aussen: readonly (readonly P2[])[]; readonly loecher?: readonly (readonly P2[])[] };
const FORM: Record<Tier, Form> = {
  A: { aussen: [[[0, 0], [0.27, 0], [0.34, 0.22], [0.66, 0.22], [0.73, 0], [1, 0], [0.66, 1], [0.34, 1]]], loecher: [[[0.41, 0.43], [0.59, 0.43], [0.5, 0.74]]] },
  B: { aussen: [[[0.04, 0], [0.64, 0], [0.87, 0.08], [0.97, 0.27], [0.9, 0.45], [0.78, 0.52], [0.88, 0.62], [0.92, 0.76], [0.84, 0.92], [0.62, 1], [0.04, 1]]], loecher: [[[0.3, 0.21], [0.58, 0.21], [0.68, 0.31], [0.58, 0.41], [0.3, 0.41]], [[0.3, 0.61], [0.56, 0.61], [0.64, 0.7], [0.56, 0.79], [0.3, 0.79]]] },
  E: { aussen: [[[0.06, 0], [0.92, 0], [0.92, 0.23], [0.34, 0.23], [0.34, 0.39], [0.8, 0.39], [0.8, 0.61], [0.34, 0.61], [0.34, 0.77], [0.9, 0.77], [0.9, 1], [0.06, 1]]] },
  M: { aussen: [[[0, 0], [0.24, 0], [0.24, 0.6], [0.42, 0.24], [0.58, 0.24], [0.76, 0.6], [0.76, 0], [1, 0], [1, 1], [0.77, 1], [0.5, 0.5], [0.23, 1], [0, 1]]] },
  O: { aussen: [kreis(0.5, 0.5, 0.5, 22)], loecher: [kreis(0.5, 0.5, 0.25, 16)] },
  S: { aussen: [zug([[0.88, 0.76], [0.72, 0.87], [0.45, 0.88], [0.23, 0.79], [0.2, 0.64], [0.36, 0.54], [0.64, 0.46], [0.8, 0.36], [0.77, 0.2], [0.55, 0.12], [0.3, 0.13], [0.12, 0.24]], 0.24)] },
  Z: { aussen: [[[0, 0], [1, 0], [1, 0.24], [0.4, 0.24], [1, 0.8], [1, 1], [0, 1], [0, 0.76], [0.6, 0.76], [0, 0.2]]] },
  a: { aussen: [[...kreis(0.45, 0.45, 0.45, 20).slice(0, 19), [0.7, 0], [0.98, 0], [0.98, 0.9], [0.72, 0.9]]], loecher: [kreis(0.45, 0.45, 0.2, 12)] },
  '!': { aussen: [[[0.4, 0.38], [0.6, 0.38], [0.7, 1], [0.3, 1]], kreis(0.5, 0.15, 0.15, 12)] },
};
const FARBE: Record<Tier, number> = { A: 0xc8443a, B: 0x3f78b8, E: 0xe0a83c, M: 0x4b9560, O: 0xd9763a, S: 0x8a5aa0, Z: 0x2f8f94, a: 0xe58a80, '!': EINBAND.tinte };
const MASS: Partial<Record<Tier, number>> = { a: 1.05, '!': 1.6 };
const DICK = 0.5, FASE = 0.05;

const koerper = (t: Tier): THREE.BufferGeometry => einmal(`buchstabe${t}`, () => {
  const { aussen, loecher = [] } = FORM[t], k = MASS[t] ?? GROSS, v = ([x, y]: P2) => new THREE.Vector2((x - 0.5) * k, (y - 0.5) * k);
  const shapes = aussen.map((p) => { const s = new THREE.Shape(p.map(v)); s.holes.push(...loecher.map((l) => new THREE.Path(l.map(v)))); return s; });
  return new THREE.ExtrudeGeometry(shapes, { depth: DICK - 2 * FASE, bevelEnabled: true, bevelThickness: FASE, bevelSize: FASE, bevelOffset: -FASE, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, FASE - DICK / 2);
});
export const buchstabe = (t: Tier): Draw => (g) => { g.add(koerper(t), 0, 0, 0, 1, 1, 1, FARBE[t], { snow: 0.15 }); };
