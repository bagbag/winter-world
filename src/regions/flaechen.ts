import * as THREE from 'three';
import type { Geo, Opt } from '../view/geo.ts';
import type { V3 } from './model.ts';

/** Gebogene Flächen für alle Regionen: Stützstellen, Mischfarbe, Netz. Bänder auf Fußwegen stehen in wegband.ts. */

const A = new THREE.Color(), B = new THREE.Color();
/** Mischfarbe, linear gerechnet; `k` hellt auf oder dunkelt ab. */
export const mix = (a: number, b: number, t: number, k = 1): THREE.Color => A.set(a).clone().lerp(B.set(b), Math.min(1, Math.max(0, t))).multiplyScalar(k);
/** n + 1 Stützstellen von a bis b; ohne Angabe die ganzen Zahlen 0 … n */
export const steps = (n: number, a = 0, b = n): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

export type Tone = number | THREE.Color;
export type GridOpt = Opt & {
  /** Farbe je Ecke, weich verlaufend. `color` nennt dazu den mittleren Ton, aus dem ein Innenraum sein Streulicht mischt; 0 heißt weiß. */
  shade?: (u: number, v: number) => THREE.Color;
  /** Farbe je Feld, mit harter Kante */
  cell?: (i: number, j: number) => Tone;
  skip?: (i: number, j: number) => boolean;
  /** auch die Rückseite zeichnen */
  both?: boolean;
  flip?: boolean;
  /** Fläche schließt sich in u: Naht glätten */
  closed?: boolean;
  /** Normalen aller Ecken glätten, die näher als dieses Maß beieinander liegen */
  weld?: number;
};
/** Gebogene Fläche über den Stützstellen us × vs. Schauseite ist u × v. */
export function grid(g: Geo, us: readonly number[], vs: readonly number[], at: (u: number, v: number) => V3, color: number, o: GridOpt = {}): void {
  const nu = us.length, nv = vs.length, p: number[] = [], idx: number[] = [], cells: Tone[] = [];
  for (const v of vs) for (const u of us) p.push(...at(u, v));
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
    if (o.skip?.(i, j)) continue;
    const a = j * nu + i, q = [a, a + 1, a + nu + 1, a, a + nu + 1, a + nu];
    for (const t of [q.slice(0, 3), q.slice(3)]) {
      const [x, y, z] = t as [number, number, number], d = (m: number, n: number) => Math.abs(p[m * 3]! - p[n * 3]!) + Math.abs(p[m * 3 + 1]! - p[n * 3 + 1]!) + Math.abs(p[m * 3 + 2]! - p[n * 3 + 2]!);
      if (d(x, y) < 1e-6 || d(y, z) < 1e-6 || d(z, x) < 1e-6) continue;
      idx.push(...(o.flip ? [x, z, y] : t));
      if (o.cell) cells.push(o.cell(i, j));
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  b.setIndex(idx);
  b.computeVertexNormals();
  if (o.closed) {
    const n = b.getAttribute('normal');
    for (let j = 0; j < nv; j++) {
      const a = j * nu, e = a + nu - 1, s = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, e)).normalize();
      n.setXYZ(a, s.x, s.y, s.z);
      n.setXYZ(e, s.x, s.y, s.z);
    }
  }
  if (o.weld) {
    const n = b.getAttribute('normal'), sum = new Map<string, THREE.Vector3>(), key = (i: number) => p.slice(i * 3, i * 3 + 3).map((q) => Math.round(q / o.weld!)).join();
    for (let i = 0; i < n.count; i++) { const k = key(i), s = sum.get(k) ?? new THREE.Vector3(); sum.set(k, s.add(new THREE.Vector3().fromBufferAttribute(n, i))); }
    for (let i = 0; i < n.count; i++) { const s = sum.get(key(i))!.clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  }
  const base = o.cell || (o.shade && !color) ? 0xffffff : color;
  if (o.shade) {
    const m = new THREE.Color(base);
    b.setAttribute('color', new THREE.Float32BufferAttribute(vs.flatMap((v) => us.flatMap((u) => { const c = o.shade!(u, v); return [c.r / m.r, c.g / m.g, c.b / m.b]; })), 3));
  }
  const f = b.toNonIndexed();
  if (o.cell) f.setAttribute('color', new THREE.Float32BufferAttribute(cells.flatMap((c) => { const q = A.set(c).toArray(); return [...q, ...q, ...q]; }), 3));
  g.add(f, 0, 0, 0, 1, 1, 1, base, o);
  if (o.both) {
    const back = f.clone();
    for (const name of ['position', 'normal', 'color']) {
      const q = back.getAttribute(name);
      if (!q) continue;
      for (let i = 0; i < q.count; i += 3) { const s = [q.getX(i), q.getY(i), q.getZ(i)] as const; q.setXYZ(i, q.getX(i + 1), q.getY(i + 1), q.getZ(i + 1)); q.setXYZ(i + 1, ...s); }
      if (name === 'normal') for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i));
    }
    g.add(back, 0, 0, 0, 1, 1, 1, base, o);
  }
}
