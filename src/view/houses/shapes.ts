/** Formen, die der Sammler `Geo` nicht kennt. Alle ohne Dreiecksliste, damit er sie direkt aufnimmt. */
import * as THREE from 'three';
import type { Rng } from '../../core/math.ts';

export type P2 = readonly [number, number];
type P3 = readonly [number, number, number];
const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
const geometry = (pos: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
};
/** Viereck, von außen gesehen gegen den Uhrzeigersinn */
const quad = (out: number[], a: P3, b: P3, c: P3, d: P3): void => {
  out.push(...a, ...b, ...c, ...a, ...c, ...d);
};

/** Quader ohne Rückseite für alles, was an einer Wand sitzt: 10 statt 12 Dreiecke. Rückseite auf z = 0. */
export const plateShape = (): THREE.BufferGeometry =>
  once('platte', () => {
    const o: number[] = [], a = -0.5, b = 0.5;
    quad(o, [a, a, 1], [b, a, 1], [b, b, 1], [a, b, 1]);
    quad(o, [a, a, 0], [a, a, 1], [a, b, 1], [a, b, 0]);
    quad(o, [b, a, 1], [b, a, 0], [b, b, 0], [b, b, 1]);
    quad(o, [a, b, 1], [b, b, 1], [b, b, 0], [a, b, 0]);
    quad(o, [a, a, 0], [b, a, 0], [b, a, 1], [a, a, 1]);
    return geometry(o);
  });
/** Nische: fünf nach innen gewandte Flächen, vorn offen. Öffnung auf z = 0, Tiefe 1. */
export const caveShape = (): THREE.BufferGeometry =>
  once('nische', () => {
    const o: number[] = [], a = -0.5, b = 0.5;
    quad(o, [a, a, -1], [b, a, -1], [b, b, -1], [a, b, -1]);
    quad(o, [a, a, 0], [a, a, -1], [a, b, -1], [a, b, 0]);
    quad(o, [b, a, -1], [b, a, 0], [b, b, 0], [b, b, -1]);
    quad(o, [a, a, 0], [b, a, 0], [b, a, -1], [a, a, -1]);
    quad(o, [a, b, -1], [b, b, -1], [b, b, 0], [a, b, 0]);
    return geometry(o);
  });
export const bulbShape = (): THREE.BufferGeometry => once('birne', () => new THREE.OctahedronGeometry(1));
/** Eiszapfen: Spitze unten, drei Seiten */
export const icicleShape = (): THREE.BufferGeometry =>
  once('zapfen', () => {
    const o: number[] = [], p = [0, 1, 2].map((i): P3 => [Math.cos(i * 2.094), 0, Math.sin(i * 2.094)]);
    for (let i = 0; i < 3; i++) o.push(...p[i]!, ...p[(i + 1) % 3]!, 0, -1, 0);
    return geometry(o);
  });
/** Kranz aus wenigen Flächen, Ring in der xy-Ebene */
/** Stab entlang z: vier Seiten, offene Enden, 8 statt 24 Dreiecke */
export const rodShape = (): THREE.BufferGeometry =>
  once('stab', () => {
    const o: number[] = [], c: P2[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let i = 0; i < 4; i++) {
      const a = c[i]!, b = c[(i + 1) % 4]!;
      quad(o, [...a, -0.5], [...b, -0.5], [...b, 0.5], [...a, 0.5]);
    }
    return geometry(o);
  });
/** Schlanker Ring aus 42 Dreiecken statt 216 */
export const hoopShape = (): THREE.BufferGeometry => once('ring', () => new THREE.TorusGeometry(1, 0.16, 3, 7).toNonIndexed());
export const wreathShape = (): THREE.BufferGeometry => once('kranz', () => new THREE.TorusGeometry(1, 0.34, 4, 9).toNonIndexed());

/** Flacher Rahmen um eine Öffnung w x h */
export const ringShape = (w: number, h: number, b: number, t: number): THREE.BufferGeometry =>
  once(`rahmen${w.toFixed(2)}/${h.toFixed(2)}/${b}/${t}`, () => {
    const o: number[] = [], x = w / 2, y = h / 2, X = x + b, Y = y + b;
    const I: P2[] = [[-x, -y], [x, -y], [x, y], [-x, y]], A: P2[] = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a = A[i]!, c = A[j]!, e = I[i]!, f = I[j]!;
      quad(o, [...a, t], [...c, t], [...f, t], [...e, t]);
      quad(o, [...a, 0], [...c, 0], [...c, t], [...a, t]);
      quad(o, [...f, 0], [...e, 0], [...e, t], [...f, t]);
    }
    return geometry(o);
  });

/** Ebenes Vieleck mit Dicke t. Punkte gegen den Uhrzeigersinn; `back` schließt die Rückseite. */
export function slabShape(poly: readonly P2[], t: number, back = false): THREE.BufferGeometry {
  const o: number[] = [], v = poly.map(([x, y]) => new THREE.Vector2(x, y));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, []) as [number, number, number][]) {
    for (const i of [a, b, c]) o.push(...poly[i]!, t);
    if (back) for (const i of [a, c, b]) o.push(...poly[i]!, 0);
  }
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    quad(o, [...a, 0], [...b, 0], [...b, t], [...a, t]);
  });
  return geometry(o);
}
/** Bogenstein über einem Fenster: unten gerade, oben Segmentbogen */
export const archShape = (w: number, rise: number, low: number, t: number): THREE.BufferGeometry =>
  once(`bogen${w.toFixed(2)}/${rise}/${low}/${t}`, () => {
    const p: P2[] = [[-w / 2, 0], [w / 2, 0]];
    for (let i = 0; i <= 5; i++) {
      const u = 0.5 - i / 5;
      p.push([u * w, low + rise * (1 - 4 * u * u)]);
    }
    return slabShape(p, t);
  });

export type Hole = { x0: number; x1: number; y0: number; y1: number; depth: number };
/**
 * Wand mit echten Öffnungen und Laibungen. Die ersten beiden Punkte sind die Unterkante von links nach rechts;
 * Öffnungen, die sie berühren, schneiden bis zum Boden durch.
 */
export function wallShape(contour: readonly P2[], holes: readonly Hole[]): THREE.BufferGeometry {
  const base = contour[0]![1];
  const doors = holes.filter((h) => h.y0 <= base + 1e-3).sort((a, b) => a.x0 - b.x0);
  const pts: P2[] = [contour[0]!];
  for (const h of doors) pts.push([h.x0, base], [h.x0, h.y1], [h.x1, h.y1], [h.x1, base]);
  pts.push(...contour.slice(1));
  const inner = holes.filter((h) => h.y0 > base + 1e-3).map((h): P2[] => [[h.x0, h.y0], [h.x0, h.y1], [h.x1, h.y1], [h.x1, h.y0]]);
  const V = (l: readonly P2[]) => l.map(([x, y]) => new THREE.Vector2(x, y));
  const all = [...pts, ...inner.flat()], o: number[] = [];
  for (const f of THREE.ShapeUtils.triangulateShape(V(pts), inner.map(V))) {
    const [a, b, c] = f.map((i) => all[i]!) as [P2, P2, P2];
    const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    for (const p of ccw ? [a, b, c] : [a, c, b]) o.push(p[0], p[1], 0);
  }
  for (const h of holes) {
    const { x0, x1, y0, y1 } = h, z = -h.depth;
    quad(o, [x0, y0, 0], [x0, y0, z], [x0, y1, z], [x0, y1, 0]);
    quad(o, [x1, y0, z], [x1, y0, 0], [x1, y1, 0], [x1, y1, z]);
    quad(o, [x0, y1, z], [x1, y1, z], [x1, y1, 0], [x0, y1, 0]);
    if (y0 > base + 1e-3) quad(o, [x0, y0, 0], [x1, y0, 0], [x1, y0, z], [x0, y0, z]);
  }
  return geometry(o);
}

/* ------------------------------------------------------------------ Dach */

/**
 * Eine Dachfläche im eigenen Rahmen: Traufe entlang x bei (y0, z0), oberer Rand bei (y1, z1).
 * `half` nennt je Höhe v (0 Traufe, 1 oben) die halbe Breite; so entstehen Rechteck, Trapez und Walm.
 */
export type Face = { ry: number; y0: number; z0: number; y1: number; z1: number; half: readonly P2[]; x?: number };
export const halfAt = (f: Face, v: number): number => {
  const l = f.half;
  if (v <= l[0]![0]) return l[0]![1];
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1]!, b = l[i]!;
    if (v <= b[0]) return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0] || 1);
  }
  return l[l.length - 1]![1];
};
export const slopeOf = (f: Face): number => Math.hypot(f.y1 - f.y0, f.z0 - f.z1);
/** Punkt auf der Fläche, um h senkrecht zur Fläche angehoben */
export const onFace = (f: Face, x: number, v: number, h = 0): [number, number, number] => {
  const L = slopeOf(f);
  return [x + (f.x ?? 0), f.y0 + (f.y1 - f.y0) * v + ((f.z0 - f.z1) / L) * h, f.z0 + (f.z1 - f.z0) * v + ((f.y1 - f.y0) / L) * h];
};
/** Ziegelreihen als Sägezahn samt Traufkante */
export function coursesShape(f: Face, row: number, lift: number): THREE.BufferGeometry {
  const o: number[] = [], n = Math.max(1, Math.round(slopeOf(f) / row));
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, A = halfAt(f, a), B = halfAt(f, b), base = i ? 0 : -0.1;
    quad(o, onFace(f, -A, a, lift), onFace(f, A, a, lift), onFace(f, B, b, 0), onFace(f, -B, b, 0));
    quad(o, onFace(f, -A, a, base), onFace(f, A, a, base), onFace(f, A, a, lift), onFace(f, -A, a, lift));
  }
  return geometry(o);
}
/** Unterseite des Dachs, zugleich Schattenwerfer */
export function soffitShape(f: Face, drop = 0.1): THREE.BufferGeometry {
  const o: number[] = [];
  for (let i = 1; i < f.half.length; i++) {
    const [a, A] = f.half[i - 1]!, [b, B] = f.half[i]!;
    quad(o, onFace(f, A, a, -drop), onFace(f, -A, a, -drop), onFace(f, -B, b, -drop), onFace(f, B, b, -drop));
  }
  return geometry(o);
}
export type SnowOpts = { from: number; to?: number; rag: number; thick: number; inset: number; cell?: number };
/** Schneedecke: liegt parallel auf der Fläche, rundet zum Rand ab und endet unten unregelmäßig. */
export function snowShape(f: Face, rng: Rng, s: SnowOpts): THREE.BufferGeometry {
  const L = slopeOf(f), wide = halfAt(f, Math.max(0, s.from)) * 2, n = Math.max(2, Math.round(wide / (s.cell ?? 0.5)));
  const us = [0, Math.min(0.2, 0.1 / wide), ...Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), 1 - Math.min(0.2, 0.1 / wide), 1];
  // Der obere Rand liegt über dem Sägezahn der Ziegel (0,045), sonst läuft er in dessen Flächen.
  const top = s.to ?? 1, pos: number[] = [], idx: number[] = [], phase = rng() * 9;
  us.forEach((u, i) => {
    const edge = i === 0 || i === us.length - 1;
    const wave = Math.sin(u * wide * 1.3 + phase) * 0.6 + (rng() - 0.5) * 1.1;
    const lo = s.from + (s.rag * wave) / L, full = s.thick * (0.86 + rng() * 0.28);
    const rows: P2[] = [[lo, s.from < 0.02 ? -0.02 : 0.02], [lo + 0.05 / L, full * 0.72], [lo + (top - lo) * 0.42, full], [top, s.to === undefined ? full : 0.05]];
    for (const [v, h] of rows) {
      const half = Math.max(0, halfAt(f, Math.max(0, v)) - s.inset), x = (u * 2 - 1) * half;
      const p = onFace(f, x, v, edge ? Math.min(h, 0.03) : v === 1 ? 0 : h);
      // Am First treffen sich beide Seiten: dort senkrecht statt quer zur Fläche anheben
      if (v === 1 && !edge) p[1] += h * 1.15;
      pos.push(...p);
    }
  });
  for (let i = 0; i + 1 < us.length; i++)
    for (let k = 0; k < 3; k++) {
      const a = i * 4 + k, b = a + 4;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
