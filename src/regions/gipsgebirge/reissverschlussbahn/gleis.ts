import { clamp, smooth } from '../../../core/math.ts';

/**
 * Lage der Strecke im Raum, ohne three: Bild und Simulation rechnen mit derselben Kurve, sonst säße der Fahrgast neben dem Wagen.
 * In der Ausweiche teilt sich das Gleis. Seite 1 liegt links der Bergfahrt, −1 rechts.
 */
type V3 = readonly [x: number, y: number, z: number];
export type Seite = 1 | -1;
export type Ort = { readonly x: number; readonly y: number; readonly z: number; /** Richtung bergauf */ readonly ry: number; /** Steigung in rad */ readonly steigung: number };
export type Gleis = {
  readonly len: number;
  /** Abstand der Stützstellen, ihre Lage und Richtung */
  readonly step: number; readonly punkte: readonly V3[]; readonly richtung: readonly V3[];
  /** Abstand der beiden Gleise von der Mitte */
  readonly spreiz: (s: number) => number;
  readonly ort: (at: number, seite?: Seite, quer?: number, hoch?: number) => Ort;
};
/** Halber Gleisabstand in der Mitte der Ausweiche */
export const WEICHE = 2.3;

const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
/** Zentripetale Kurve durch alle Punkte, `t` von 0 bis 1 */
function kurve(p: readonly V3[]): (t: number) => V3 {
  const n = p.length, ende = (a: V3, b: V3): V3 => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  const q = [ende(p[0]!, p[1]!), ...p, ende(p[n - 1]!, p[n - 2]!)], dt = q.slice(1).map((b, i) => Math.sqrt(Math.hypot(...minus(b, q[i]!))));
  return (t) => {
    const f = clamp(t) * (n - 1), i = Math.min(n - 2, Math.floor(f)), w = f - i, [d0, d1, d2] = [dt[i]!, dt[i + 1]!, dt[i + 2]!];
    const one = (k: 0 | 1 | 2): number => {
      const a = q[i]![k], b = q[i + 1]![k], c = q[i + 2]![k], d = q[i + 3]![k];
      const u = ((b - a) / d0 - (c - a) / (d0 + d1) + (c - b) / d1) * d1, v = ((c - b) / d1 - (d - b) / (d1 + d2) + (d - c) / d2) * d1;
      return b + w * (u + w * (3 * (c - b) - 2 * u - v + w * (2 * (b - c) + u + v)));
    };
    return [one(0), one(1), one(2)];
  };
}

export function gleis(points: readonly V3[], [w0, w1]: readonly [number, number] = [Infinity, Infinity]): Gleis {
  const FEIN = 1200, k = kurve(points), roh = Array.from({ length: FEIN + 1 }, (_, i) => k(i / FEIN)), weg = [0];
  for (let i = 1; i <= FEIN; i++) weg.push(weg[i - 1]! + Math.hypot(...minus(roh[i]!, roh[i - 1]!)));
  const len = weg[FEIN]!, N = Math.ceil(len / 0.25), step = len / N;
  let j = 0;
  const punkte = Array.from({ length: N + 1 }, (_, i): V3 => {
    const s = i * step;
    while (j < FEIN - 1 && weg[j + 1]! < s) j++;
    return k((j + clamp((s - weg[j]!) / (weg[j + 1]! - weg[j]!))) / FEIN);
  });
  const richtung = punkte.map((_, i) => norm(minus(punkte[Math.min(N, i + 1)]!, punkte[Math.max(0, i - 1)]!)));
  const mix = (l: readonly V3[], s: number): V3 => {
    const f = clamp(s / step, 0, N - 1e-6), i = Math.floor(f), u = f - i, a = l[i]!, b = l[i + 1]!;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  };
  const spreiz = (s: number): number => WEICHE * smooth(w0, w0 + 9, s) * (1 - smooth(w1 - 9, w1, s));
  return {
    len, step, punkte, richtung, spreiz,
    ort: (at, seite = 1, quer = 0, hoch = 0) => {
      const q = (s: number) => seite * spreiz(s) + quer, d = (q(at + 0.3) - q(at - 0.3)) / 0.6, p = mix(punkte, at), t = norm(mix(richtung, at));
      // n zeigt waagerecht nach links, u senkrecht zur Strecke nach oben
      const h = Math.hypot(t[0], t[2]), nx = t[2] / h, nz = -t[0] / h, ux = t[1] * nz, uy = t[2] * nx - t[0] * nz, uz = -t[1] * nx;
      return { x: p[0] + nx * q(at) + ux * hoch, y: p[1] + uy * hoch, z: p[2] + nz * q(at) + uz * hoch, ry: Math.atan2(t[0] + nx * d, t[2] + nz * d), steigung: Math.asin(clamp(t[1], -1, 1)) };
    },
  };
}
