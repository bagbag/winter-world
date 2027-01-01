export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Rahmenratenunabhängige Annäherung. */
export const damp = (a: number, b: number, rate: number, dt: number): number => b + (a - b) * Math.exp(-rate * dt);
export const approach = (a: number, b: number, step: number): number => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));
export const angleDamp = (a: number, b: number, rate: number, dt: number): number => {
  // Meist liegt der Winkel schon in der ersten Runde, und `%` ist teuer. Das Ergebnis ist dasselbe.
  const r = b - a, q = (r > -TAU && r < TAU ? r : r % TAU) + TAU + Math.PI, d = (q < TAU ? q : q < 2 * TAU ? q - TAU : q % TAU) - Math.PI;
  return a + d * (1 - Math.exp(-rate * dt));
};

export type Rng = {
  (): number;
  range(a: number, b: number): number;
  int(n: number): number;
  pick<T>(list: readonly T[]): T;
};

/** Mulberry32 – klein, schnell, reproduzierbar. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  const f = (() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.range = (x, y) => x + (y - x) * f();
  f.int = (n) => Math.floor(f() * n);
  f.pick = (l) => l[Math.floor(f() * l.length)]!;
  return f;
}

const hash2 = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}

export function fbm(x: number, y: number, oct = 4): number {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y);
    n += a;
    a *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return s / n;
}
/** Derselbe Winkel auf dem kürzesten Weg, −π bis π */
export const short = (a: number): number => a - Math.round(a / TAU) * TAU;
