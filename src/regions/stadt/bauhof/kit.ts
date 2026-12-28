import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';

/** Gemeinsames des Bauhofs: Farben, Dächer, Bretter, Leitkegel, Säcke, Kisten, Warnleuchten. */
export type Draw = (g: Geo) => void;
export { WARE } from '../../model.ts';
export const C = {
  ziegel: 0xa8553d, ziegelDunkel: 0x8a4231, stein: 0xe0d0b2, sockel: 0x837c74, putz: 0xe9cf9c, brett: 0xa65a38, brettDunkel: 0x7f4029, creme: 0xefe0c0,
  tor: 0xb5392c, torDunkel: 0x86261d, holz: 0xb98650, holzDunkel: 0x6b452b, diele: 0x94683f, schiefer: 0x4c5560, schnee: 0xe6edf6, eisen: 0x2f5a4c, dunkel: 0x26282b,
  stahl: 0xb4bcc2, messing: 0xd9a441, senf: 0xe0a02f, warn: 0xf07a26, weiss: 0xf6f1e6, gummi: 0x2b2b2f, tanne: 0x2c5b38, birne: 0xffd9a0, leucht: 0xff9a2e, warm: 0xffb765, papier: 0xf5ecd8,
} as const;
/** Höhe der Rampe und der Paletten darauf, auf der die Päckchen liegen */
export const DECK = 0.98, PALLET = 1.02;
export const times = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) f(i); };
/** Wiederholbares Streuen, 0…1 */
export const scatter = (n: number): number => {
  const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};
export const still = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const;

/** Unter Dach bleibt kein Schnee liegen. */
export const dry = (fn: Draw): Draw => (g) => {
  const old = g.snow;
  g.snow = 0;
  fn(g);
  g.snow = old;
};
/** Leuchtet am Netz */
export const lit = (k: number): Opt => ({ glow: k, snow: 0 });

const QUAD = new THREE.PlaneGeometry(1, 1).toNonIndexed(), DISC = new THREE.CircleGeometry(1, 12).toNonIndexed();
/** Aufgemaltes nach +z; y ist die Mitte. */
export const mark = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(QUAD, x, y, z, w, h, 1, color, o);
export const dot = (g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(DISC, x, y, z, r, r, 1, color, o);

const TORI = new Map<string, THREE.BufferGeometry>();
const torus = (g: Geo, tube: number, around: number, r: number, t: number, x: number, y: number, z: number, color: number, o?: Opt): void => {
  const key = `${(t / r).toFixed(2)}/${around}`;
  let q = TORI.get(key);
  if (!q) TORI.set(key, (q = new THREE.TorusGeometry(1, t / r, tube, around).toNonIndexed()));
  g.add(q, x, y, z, r, r, r, color, o);
};
/** Reifen, Achse z, Mitte bei x, y, z */
export const tyre = (g: Geo, r: number, t: number, x: number, y: number, z: number, o: Opt = {}, color: number = C.gummi): void => torus(g, 6, 16, r, t, x, y, z, color, o);
/** Kleiner Ring, Bügel oder Henkel: 88 statt der 216 Dreiecke von `Geo.torus` */
export const ring = (g: Geo, r: number, t: number, x: number, y: number, z: number, color: number, o?: Opt): void => torus(g, 4, 11, r, t, x, y, z, color, o);

/** Dreieckige Giebelwand in der xy-Ebene, Fuß bei y, Mitte der Dicke bei z */
export function gable(g: Geo, half: number, h: number, x: number, y: number, z: number, t: number, color: number, o?: Opt): void {
  const s = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, h)]);
  const e = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }), q = e.index ? e.toNonIndexed() : e;
  g.add(q, x, y, z - t / 2, 1, 1, 1, color, o);
  q.dispose();
}
/**
 * Satteldach aus zwei Platten mit Schneeauflage. First entlang `axis` von a bis b, quer dazu um `mid` mit halber Breite
 * `half` samt Überstand. `eave` und `ridge` sind Unterkanten.
 */
export function saddle(g: Geo, axis: 'x' | 'z', a: number, b: number, mid: number, half: number, eave: number, ridge: number, t = 0.12, color: number = C.schiefer): void {
  const slope = Math.atan2(ridge - eave, half), len = half / Math.cos(slope), l = b - a, m = (a + b) / 2;
  const slab = (side: number, d: number, lift: number, thick: number, size: number, c: number, k: number, snow: number) => {
    const n = lift + thick / 2, q = side * (d + Math.sin(slope) * n), y = ridge - Math.tan(slope) * d + Math.cos(slope) * n - thick / 2;
    if (axis === 'x') g.box(l - k * 2, thick, size, m, y, mid + q, c, { rx: slope * side, snow });
    else g.box(size, thick, l - k * 2, mid + q, y, m, c, { rz: -slope * side, snow });
  };
  for (const s of [-1, 1]) {
    slab(s, half / 2, 0, t, len, color, 0, 0.2);
    slab(s, half / 2 - 0.03, t, 0.12, len - 0.1, C.schnee, 0.07, 1);
  }
  const top = ridge + (t + 0.05) / Math.cos(slope);
  if (axis === 'x') g.box(l - 0.14, 0.11, 0.3, m, top, mid, C.schnee);
  else g.box(0.3, 0.11, l - 0.14, mid, top, m, C.schnee);
}

/** Leitkegel mit Fuß, zwei weißen Ringen und Kappe */
export function cone(g: Geo, x: number, y: number, z: number, h = 0.55, o: Opt = {}): void {
  const r = h * 0.3, band = (a: number, b: number, c: number, k = 1) => {
    const ra = r * (1 - a * 0.86) * k, rb = r * (1 - b * 0.86) * k;
    g.cyl(rb, ra, (b - a) * h, x, y + a * h, z, c, o, 9);
  };
  g.box(r * 2.3, h * 0.07, r * 2.3, x, y, z, C.dunkel, o);
  band(0.07, 0.36, C.warn);
  band(0.36, 0.54, C.weiss);
  band(0.54, 0.7, C.warn);
  band(0.7, 0.82, C.weiss);
  band(0.82, 1, C.warn);
}
/** Gelbe Baustellenleuchte, Fuß bei y */
export function beacon(g: Geo, x: number, y: number, z: number, s = 1, glow = 3.2): void {
  g.box(0.2 * s, 0.13 * s, 0.13 * s, x, y, z, C.senf, { snow: 0 });
  g.cyl(0.095 * s, 0.095 * s, 0.09 * s, x, y + 0.19 * s, z, C.leucht, { rx: Math.PI / 2, glow, snow: 0 }, 12);
  ring(g, 0.1 * s, 0.018 * s, x, y + 0.235 * s, z, C.senf, { snow: 0 });
}
/** Sack, liegend; y ist die Unterkante. */
export function sack(g: Geo, x: number, y: number, z: number, color: number, ry = 0, s = 1): void {
  g.ball(0.25 * s, x, y + 0.1 * s, z, color, { ry, sx: 1.25, sy: 0.44, sz: 0.8 }, 7);
  const c = Math.cos(ry), q = Math.sin(ry);
  for (const e of [-1, 1]) g.box(0.06 * s, 0.05 * s, 0.2 * s, x + c * e * 0.31 * s, y + 0.08 * s, z - q * e * 0.31 * s, color, { ry });
}
/** Lattenkiste. `open` lässt den Deckel weg und füllt sie mit Kugeln dieser Farbe. */
export function crate(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, open?: number, color: number = C.holz): void {
  g.at(x, y, z, ry, () => {
    g.box(w * 0.94, h * 0.9, d * 0.94, 0, 0, 0, C.holzDunkel);
    const n = Math.max(2, Math.round(h / 0.15));
    times(n, (i) => {
      const y0 = (i * h) / n;
      for (const s of [-1, 1]) {
        g.box(w, (h / n) * 0.8, 0.03, 0, y0, (s * d) / 2, color);
        g.box(0.03, (h / n) * 0.8, d - 0.03, (s * w) / 2, y0, 0, color);
      }
    });
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.06, h + 0.015, 0.06, (a * w) / 2, -0.005, (b * d) / 2, C.holzDunkel);
    if (open === undefined) times(3, (i) => g.box(w * 0.96, 0.03, d * 0.28, 0, h * 0.93, (i - 1) * d * 0.31, color));
    else times(8, (i) => g.ball(Math.min(w, d) * 0.17, ((i % 4) / 3 - 0.5) * w * 0.66, h * 0.95, (i < 4 ? -0.22 : 0.22) * d, open, {}, 7));
  });
}
/** Emailleschirm an einer Schnur bis `top`; y ist die Unterkante. */
export function shade(g: Geo, x: number, y: number, z: number, top: number, color: number = C.eisen, r = 0.2): void {
  g.beam([x, y + 0.15, z], [x, top, z], 0.012, C.dunkel, { snow: 0 });
  g.cyl(0.05, r, 0.15, x, y, z, color, { snow: 0 }, 12);
  g.ball(r * 0.42, x, y, z, C.birne, lit(3.6), 8);
}
/** Lichterkette aus kleinen Warnleuchten und Kugeln zwischen zwei Punkten, hängt um `sag` durch. */
export function chain(g: Geo, a: V3, b: V3, n: number, sag: number, colors: readonly number[] = [C.leucht, C.birne]): void {
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
  times(n, (i) => {
    const p = at(i / n), q = at((i + 1) / n), m = at((i + 0.5) / n);
    g.beam(p, q, 0.009, C.dunkel, { snow: 0 });
    g.ball(0.05, m[0], m[1] - 0.05, m[2], colors[i % colors.length]!, lit(3.2), 5);
  });
}
/** Tannengirlande zwischen zwei Punkten */
export function fir(g: Geo, a: V3, b: V3, n: number, sag: number): void {
  times(n + 1, (i) => {
    const t = i / n, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag;
    g.ball(0.09, a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t, i % 2 ? C.tanne : 0x356b43, { sx: 1.5, rz: i * 0.7, snow: 0.5 }, 6);
  });
}
/** Ziegelwand auflockern: einzelne Steine, Schauseite +z */
export function bricks(g: Geo, x0: number, x1: number, y0: number, y1: number, z: number, n: number, seed = 0): void {
  times(n, (i) => {
    const y = y0 + Math.floor((scatter(i + seed) * (y1 - y0)) / 0.1) * 0.1 + 0.05;
    mark(g, 0.2, 0.08, x0 + 0.12 + scatter(i + seed + 91) * (x1 - x0 - 0.24), y, z + (i % 3 ? 0.006 : 0.01), i % 3 ? C.ziegelDunkel : 0xbd6d50, { snow: 0 });
  });
}
