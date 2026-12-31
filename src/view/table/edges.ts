/** Schnittkanten der Landschaft: wo gebaut auf roh trifft, am Nordufer des Harzmeers und rund um den Tisch. */
import * as THREE from 'three';
import { makeRng } from '../../core/math.ts';
import { BORDERS, REGIONS, TABLE, isCliff, rawLevel, type Built, type RegionHeight, type RegionKey } from '../../world/table/index.ts';
import type { Geo } from '../geo.ts';

export type Rechteck = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
/** Öffnung in einer Kante bei z = `z`, etwa die Werkstatt im Hang der Stadt */
export type Opening = { readonly z: number; readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
/** Unterkante aller Schnittflächen: knapp unter der Oberseite des Rahmens */
const FOOT = -7.3;
/** Schichten von oben: Dicke, Farbe. Die letzte reicht bis unten. */
const PLY: readonly (readonly [number, number])[] = Array.from({ length: 14 }, (_, i) => [0.52, i % 2 ? 0x9c6b3a : 0xe0ba80] as const);
const LAYERS: Readonly<Record<RegionKey, readonly (readonly [number, number])[]>> = {
  stadt: [[0.34, 0xe6edf5], [1.1, 0x4a382a], [1.5, 0x6d5138], [1.6, 0x92714a], [4, 0x625c60], [30, 0x767079]],
  streichholzwald: [[0.3, 0x4c5a43], [0.9, 0x3f2c20], [1.3, 0xb98a50], [0.35, 0x7a5530], [1.3, 0xcaa064], [30, 0x6b4a31]],
  klemmenau: [[0.35, 0x1b6a4a], [0.22, 0xdcae52], [0.9, 0x14523a], [0.22, 0xdcae52], [30, 0x3a4542]],
  gipsgebirge: [[1.2, 0xf5f1e9], [0.5, 0xb9b6ab], [0.7, 0xf0ebe0], [0.5, 0xa9a69c], [1, 0xe8e2d6], [30, 0xcfc8ba]],
  buecherkuppen: Array.from({ length: 16 }, (_, i) => [0.45, i % 2 ? 0xb99c68 : 0xeadcb8] as const),
  glutwinkel: [[0.6, 0x2b2526], [0.3, 0xf0641e], [1.4, 0x3d302e], [0.8, 0xa04c2b], [30, 0x2b2526]],
  wollweiden: [[1, 0xb4585f], [1, 0xeed6b6], [1, 0x7d2c39], [1, 0xeed6b6], [1, 0x71896f], [30, 0xb4585f]],
  vorlaeufig: [[0.2, 0xc9dfe8], ...PLY],
  harzmeer: [[0.5, 0xe2c288], [1, 0xb98f5c], [30, 0x115e6c]],
};

/** Streifen aus Vierecken in Tischhöhe; Farbe je Ecke */
class Strip {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  private readonly c = new THREE.Color();
  quad(a: readonly [number, number], b: readonly [number, number], y: readonly [a0: number, a1: number, b0: number, b1: number], n: readonly [number, number, number], color: number, k = 1): void {
    const A = [a[0], y[0], a[1]], B = [b[0], y[2], b[1]], C = [b[0], y[3], b[1]], D = [a[0], y[1], a[1]];
    // Umlaufsinn nach der Normalen
    const face = (b[0] - a[0]) * n[2] - (b[1] - a[1]) * n[0] > 0;
    this.c.set(color).multiplyScalar(k);
    for (const p of face ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) this.pos.push(...p), this.nor.push(...n), this.col.push(this.c.r, this.c.g, this.c.b);
  }
  flat(x0: number, z0: number, x1: number, z1: number, y: number, color: number): void {
    this.c.set(color);
    for (const p of [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x0, y, z0], [x1, y, z1], [x1, y, z0]]) this.pos.push(...p), this.nor.push(0, 1, 0), this.col.push(this.c.r, this.c.g, this.c.b);
  }
  into(g: Geo, x: number, z: number): void {
    if (!this.pos.length) return;
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(this.pos.map((v, i) => (i % 3 === 0 ? v - x : i % 3 === 2 ? v - z : v)), 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.add(b, x, 0, z, 1, 1, 1, 0xffffff, { snow: 0 });
  }
}

/** Zwei rohe Platten auf gleicher Höhe stoßen ohne Stufe aneinander. */
const cliffs = (built: Built) => BORDERS.filter((b) => isCliff(b.first, b.second, b.axis, built) && !(!built.has(b.first) && !built.has(b.second) && rawLevel(b.first) === rawLevel(b.second)));

/** Alle Kanten als Teile von je höchstens 20 Einheiten Länge. `of` liefert die Höhe beider Seiten. */
export function buildEdges(g: Geo, of: RegionHeight, built: Built, openings: readonly Opening[] = []): void {
  const rng = makeRng(77), step = 1;
  /** Kante von a nach b (achsenparallel), oben `high`, unten `low`; Normale zeigt zur tiefen Seite. `calm` tönt weich statt je Streifen: Rund um den Tisch gäbe das ein Gitter. */
  const wall = (axis: 'x' | 'z', at: number, from: number, to: number, n: readonly [number, number, number], own: (t: number) => RegionKey, high: (t: number) => number, low: (t: number) => number, foot: (t: number) => RegionKey | null, calm = false) => {
    for (let s = from; s < to - 1e-6; s += 20) {
      const e = Math.min(to, s + 20), strip = new Strip();
      for (let t = s; t < e - 1e-6; t += step) {
        const u = Math.min(e, t + step), a: [number, number] = axis === 'x' ? [at, t] : [t, at], b: [number, number] = axis === 'x' ? [at, u] : [u, at];
        const mid = (t + u) / 2, ha = high(t), hb = high(u), la = low(t) - 0.4, lb = low(u) - 0.4;
        // Schmaler Fußstreifen: schließt die ausgesparte Geländezelle vor der Kante
        const f = foot(mid);
        if (f) {
          const x1 = b[0] + n[0] * 0.55, z1 = b[1] + n[2] * 0.55, tone = built.has(f) ? (f === 'harzmeer' ? 0x0a3947 : LAYERS[f][0]![1]) : 0xc99f63;
          strip.flat(Math.min(a[0], x1), Math.min(a[1], z1), Math.max(a[0], x1), Math.max(a[1], z1), low(mid) + 0.01, tone);
        }
        if (ha - la < 0.45 && hb - lb < 0.45) continue;
        const key = own(mid), layers = built.has(key) ? LAYERS[key] : PLY, hole = axis === 'z' ? openings.find((o) => o.z === at && mid > o.x0 && mid < o.x1) : undefined;
        const put = (a0: number, a1: number, b0: number, b1: number, color: number) => {
          if (a1 - a0 > 0.001 || b1 - b0 > 0.001) strip.quad(a, b, [a0, a1, b0, b1], n, color, calm ? 0.98 + 0.05 * Math.sin(mid * 0.23) + 0.03 * Math.sin(mid * 0.71) : 0.9 + rng() * 0.18);
        };
        let da = 0, db = 0;
        layers.forEach(([thick, color], i) => {
          const last = i === layers.length - 1, wave = (q: number) => (built.has(key) && i ? (Math.sin(q * 0.31 + i * 2) + Math.sin(q * 0.83 + i)) * 0.09 * thick : 0);
          const ta = Math.max(la, ha - da), tb = Math.max(lb, hb - db);
          da += Math.min(thick, 6) + wave(t), db += Math.min(thick, 6) + wave(u);
          const ba = last ? la : Math.max(la, ha - da), bb = last ? lb : Math.max(lb, hb - db);
          if (!hole) return put(Math.min(ta, ba), ta, Math.min(tb, bb), tb, color);
          const c = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
          put(c(ba, hole.y1, 99), c(ta, hole.y1, 99), c(bb, hole.y1, 99), c(tb, hole.y1, 99), color);
          put(c(ba, -99, hole.y0), c(ta, -99, hole.y0), c(bb, -99, hole.y0), c(tb, -99, hole.y0), color);
        });
      }
      const c = (s + e) / 2;
      strip.into(g, axis === 'x' ? at : c, axis === 'x' ? c : at);
    }
  };
  for (const b of cliffs(built)) {
    const at = (key: RegionKey, d: number) => (t: number) => (b.axis === 'x' ? of(key, b.at + d * b.side, t) : of(key, t, b.at + d * b.side));
    const h1 = at(b.first, 0), h2 = at(b.second, 0.5), dir = (s: number): readonly [number, number, number] => (b.axis === 'x' ? [s, 0, 0] : [0, 0, s]);
    // Beide Richtungen: Die höhere Seite wechselt mitunter entlang einer Kante.
    wall(b.axis, b.at, b.from, b.to, dir(b.side), () => b.first, h1, h2, () => b.second);
    wall(b.axis, b.at + 0.5 * b.side, b.from, b.to, dir(-b.side), () => b.second, h2, h1, () => null);
  }
  // Rund um den Tisch, unten vom Rahmen verdeckt
  const T = TABLE, rim = () => FOOT;
  for (const { bounds: q, key } of REGIONS) {
    for (const [z, s] of [[T.z0, -1], [T.z1, 1]] as const) if (q.z0 === z || q.z1 === z) wall('z', z, q.x0, q.x1, [0, 0, s], () => key, (t) => of(key, t, z), rim, () => null, true);
    for (const [x, s] of [[T.x0, -1], [T.x1, 1]] as const) if (q.x0 === x || q.x1 === x) wall('x', x, q.z0, q.z1, [s, 0, 0], () => key, (t) => of(key, x, t), rim, () => null, true);
  }
}
/** Was `edgeCut` aus dem Gelände schneidet, als Rechtecke */
export const edgeRects = (built: Built): Rechteck[] => cliffs(built).map((b) => {
  const lo = Math.min(b.at, b.at + 0.5 * b.side) + 0.004, hi = lo + 0.492;
  return b.axis === 'x' ? { x0: lo, x1: hi, z0: b.from, z1: b.to } : { x0: b.from, x1: b.to, z0: lo, z1: hi };
});
/** Bedingung im Bodenshader: verwirft die halbe Rasterzelle, in der das Gelände eine Kante als Schräge zeichnen würde. */
export function edgeCut(built: Built): string {
  const f = (v: number) => v.toFixed(3), cuts = edgeRects(built).map((r) => `(vWp.x>${f(r.x0)}&&vWp.x<${f(r.x1)}&&vWp.z>${f(r.z0)}&&vWp.z<${f(r.z1)})`);
  return cuts.length ? `if (${cuts.join('||')}) discard;` : '';
}
