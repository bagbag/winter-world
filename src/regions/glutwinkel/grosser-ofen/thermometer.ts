import { TAU, clamp, smooth } from '../../../core/math.ts';
import type { Model, V3 } from '../../model.ts';
import { steps } from '../../flaechen.ts';
import { C, DRY, bar, circle, flat, icicle, pin, pipe, print, put, route, spin, star, type P2 } from './kit.ts';

/** Thermometerturm: 31 hoch, von beiden Seiten lesbar. Neben den Zahlen stehen Bilder. */
export type ThermometerState = { readonly celsius: number; /** Wäscheklammer am Stand von gestern */ readonly gestern: number; /** Ausschlag der Nullpunkt-Glocke in rad */ readonly glocke?: number };

const ZERO = 17, GRAD = 0.44, FOOTING = 5.2, TOP = 28.2, X = 2.75, HALF = 0.95, DEEP = 0.24;
const yOf = (t: number): number => ZERO + GRAD * clamp(t, -22, 22);

/** Vorschlag, solange die Welt keine eigene Temperatur führt. Rein aus dem Zustand, ohne Gedächtnis. */
export function celsius(w: { readonly daylight: number; readonly weather: { readonly cloud: number; readonly snowfall: number; readonly wind: number; readonly mist: number } }): number {
  const { cloud, snowfall, wind, mist } = w.weather;
  return -9 + 12 * smooth(0, 1, w.daylight) * (1 - 0.55 * cloud) + 5 * cloud * (1 - w.daylight) - 3.5 * snowfall - 4 * wind + 2 * mist;
}

const icon = (put2: (p: readonly P2[], color: number, layer?: number) => void, t: number): void => {
  if (t === -15) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): P2 => [c * u - s * v, s * u + c * v]; put2([at(0, -0.045), at(0.52, -0.045), at(0.52, 0.045), at(0, 0.045)], 0x3f78b8, i * 0.1); put2([at(0.28, 0), at(0.46, 0.17), at(0.52, 0.11), at(0.37, -0.03)], 0x3f78b8, i * 0.1 + 0.05); }
  if (t === -5) { put2([[-0.3, -0.5], [0.22, -0.5], [0.24, 0.05], [0.16, 0.36], [-0.04, 0.46], [-0.24, 0.36], [-0.32, 0.05]], C.rot); put2([[0.2, -0.2], [0.44, 0.04], [0.42, 0.2], [0.3, 0.2], [0.18, 0.06]], C.rot, 0.2); put2(bar(-0.33, -0.56, 0.25, -0.36), C.creme, 1); }
  if (t === 5) put2([[0, 0.56], ...steps(12).map((i): P2 => { const a = 0.4 - (i / 12) * (Math.PI + 0.8); return [Math.cos(a) * 0.34, -0.14 + Math.sin(a) * 0.34]; })], 0x4f97b8);
  if (t === 15) { put2(circle(0.27, 0, 0, 16), 0xf0a830, 1); put2(star(0.55, 0.62, 10), 0xe8842c); }
};

export const thermometer: Model<ThermometerState> = {
  name: 'Thermometerturm',
  area: { x0: -6.8, x1: 7.4, z0: -5.6, z1: 5.6, top: 31.4 },
  base: (g) => {
    spin(g, [[5.4, -0.3], [5.4, 0.35], [5.2, 0.5], [0, 0.5]], C.kork, { seg: 32, snow: 0.8 });
    spin(g, [[3.6, 0.5], [3.6, 0.95], [3.45, 1.05], [0, 1.05]], C.ziegel, { seg: 28, snow: 0.5 });
    // Messingschale um die Kugel
    spin(g, [[1.5, 1], [1.1, 1.5], [1.6, 2], [2.05, 2.8], [2.15, 3], [2, 3.05], [1.7, 2.5]], C.messing, { seg: 24, soft: true, snow: 0.1, glow: 0.04 });
    // Zwei Skalenbretter, dazwischen das Rohr
    for (const s of [-1, 1]) {
      g.box(HALF * 2, TOP - 0.7, DEEP * 2, s * X, 1, 0, C.creme, { snow: 0, glow: 0.07 });
      g.box(0.16, TOP - 0.687, DEEP * 2 + 0.16, s * (X + HALF + 0.05), 0.995, 0, C.holz, DRY);
      g.box(0.16, TOP - 0.687, DEEP * 2 + 0.16, s * (X - HALF - 0.05), 0.995, 0, C.holz, DRY);
      for (const z of [-1, 1]) g.beam([s * 3.6, 7.2, 0], [s * 3.9, 0.4, z * 3.2], 0.16, C.holz, { snow: 0.1 });
    }
    for (const y of [6, 27.7]) g.box(7.7, 0.4, DEEP * 2 + 0.3, 0, y, 0, C.holz, { snow: 0.6 });
    g.box(8.1, 0.34, 1.1, 0, 28.6, 0, C.holzDunkel, { snow: 1 });
    // Rohr: leer hell, gefüllt rot
    g.cyl(0.5, 0.5, TOP - FOOTING + 0.3, 0, FOOTING - 0.3, 0, 0xdfe9ec, { snow: 0, glow: 0.12 }, 16);
    spin(g, [[0.5, TOP], [0.42, TOP + 0.7], [0.2, TOP + 1.05], [0, TOP + 1.1]], 0xdfe9ec, { seg: 16, soft: true, snow: 0.7, glow: 0.12 });
    // Aufhängeöse: für welchen Nagel, ist nicht bekannt
    pipe(g, steps(20).map((i): V3 => { const a = (i / 20) * TAU; return [Math.sin(a) * 0.95, 30.3 - Math.cos(a) * 0.95, 0]; }), 0.17, C.messing, { seg: 7, snow: 0.5 });
    // Balkon am Nullpunkt
    // vorn eine Luke, durch die man von der Leiter steigt
    g.box(1.95, 0.2, 3, 5.875, ZERO - 0.2, 0, C.holz, { snow: 0.6 });
    for (const s of [-1, 1]) g.box(0.45, 0.2, 1, 4.675, ZERO - 0.2, s, C.holz, { snow: 0.6 });
    for (const z of [-1, 1]) g.beam([3.8, ZERO - 2.4, z * 0.2], [6.5, ZERO - 0.25, z * 1.2], 0.12, C.holzDunkel, DRY);
  },
  detail: (g) => {
    for (const f of [1, -1]) {
      const z = f * (DEEP + 0.012), turn = f > 0 ? 0 : Math.PI;
      for (const s of [-1, 1]) {
        for (let t = -20; t <= 20; t++) {
          const big = t % 10 === 0, mid = t % 5 === 0, l = big ? 0.62 : mid ? 0.46 : 0.26;
          { const h = big ? 0.045 : 0.025; put(g, flat(bar(-l / 2, -h, l / 2, h)), s * (X - HALF + 0.05 + l / 2), yOf(t), z, t === 0 ? 0x3f78b8 : t > 0 ? C.rot : C.tinte, { snow: 0, ry: turn }); }
        }
        for (const t of [-20, -10, 0, 10, 20]) {
          const x0 = s * (X + 0.26), text = String(t);
          print(g, text, t ? 0.62 : 0.85, 0.11, (x, y) => [x0 + f * x * (text.length > 2 ? 0.8 : 1), yOf(t) + (t ? 0.72 : 0.85) + y, z + f * 0.004], t === 0 ? 0x3f78b8 : t > 0 ? C.rot : C.tinte);
        }
        for (const t of [-15, -5, 5, 15]) icon((p, c, layer = 0) => put(g, flat(p), s * (X + 0.25), yOf(t) + 0.05, z + f * (0.004 + layer * 0.01), c, { ry: turn, snow: 0 }), t);
      }
      // Glanzlicht auf dem Glas
      g.box(0.09, TOP - FOOTING - 1.6, 0.02, -f * 0.2, FOOTING + 0.8, f * 0.51, 0xffffff, { snow: 0, glow: 0.2 });
    }
    // Rohrschellen
    for (const y of [8.2, 13.2, 20.8, 25.6]) { spin(g, [[0.6, -0.12], [0.66, 0], [0.6, 0.12]], C.messing, { at: [0, y, 0], seg: 14, soft: true, snow: 0.3 }); for (const s of [-1, 1]) g.beam([s * 0.6, y, 0], [s * 1.75, y, 0], 0.07, C.messing, DRY); }
    // Schrauben, größer als Köpfe
    for (const x of [-X, X]) for (const y of [6.2, 27.9]) for (const f of [1, -1]) g.cyl(0.2, 0.2, 0.08, x, y - 0.04, f * 0.4, C.stahl, { snow: 0, rx: Math.PI / 2 }, 10), g.box(0.3, 0.05, 0.03, x, y - 0.03, f * 0.45, C.eisen, { snow: 0, rz: x + y });
    // Leiter zum Nullpunkt mit zwei Rastpodesten
    const lx = 4.15;
    for (const z of [-0.36, 0.36]) g.beam([lx, 0.4, z], [lx, ZERO + 1, z], 0.055, C.holzDunkel, DRY);
    for (let i = 0; i < 37; i++) g.beam([lx, 0.85 + i * 0.44, -0.36], [lx, 0.85 + i * 0.44, 0.36], 0.036, C.holz, { snow: 0.2 });
    for (const y of [5.7, 11.3]) { g.box(0.85, 0.12, 1.5, 5.25, y, 0, C.holz, { snow: 0.6 }); g.beam([4.3, y - 1, 0.6], [5.4, y, 0.6], 0.07, C.holzDunkel, DRY); for (const z of [-0.65, 0.65]) pin(g, 5.55, y + 0.12, z, 0.95, C.creme); g.beam([5.55, y + 0.85, -0.65], [5.55, y + 0.85, 0.65], 0.025, 0xd9c7a0, DRY); }
    // Balkon: Geländer, Bank, Fähnchen, Glockengalgen
    const posts: readonly P2[] = [[4.6, 1.4], [5.7, 1.4], [6.75, 1.4], [6.75, 0.45], [6.75, -0.45], [6.75, -1.4], [5.7, -1.4], [4.6, -1.4]];
    posts.forEach(([x, z], i) => pin(g, x, ZERO, z, 0.95, i % 2 ? C.creme : 0x3f78b8));
    for (const h of [0.45, 0.85]) for (let i = 1; i < posts.length; i++) g.beam([posts[i - 1]![0], ZERO + h, posts[i - 1]![1]], [posts[i]![0], ZERO + h, posts[i]![1]], 0.026, 0xd9c7a0, DRY);
    g.box(0.5, 0.1, 1.7, 6.35, ZERO + 0.42, 0, C.rot, { snow: 0.3 });
    for (const z of [-0.65, 0.65]) g.box(0.4, 0.42, 0.12, 6.35, ZERO, z, C.holzDunkel, DRY);
    pipe(g, route([[4.65, ZERO, -1.2], [4.65, ZERO + 2.7, -1.2], [5.4, ZERO + 2.7, -1.2]], 0.5, 9), 0.06, C.eisen, { seg: 6, snow: 0.3 });
    // Fernglas der Ableserin, Notizbuch, Tee
    for (const s of [-0.08, 0.08]) g.beam([5.75, ZERO + 0.94, 1.38 + s], [6.05, ZERO + 0.99, 1.44 + s], 0.07, C.tinte, DRY);
    g.box(0.3, 0.05, 0.22, 6.35, ZERO + 0.52, -0.45, 0x3f78b8, { snow: 0, ry: 0.4 });
    // Abspannung aus Garn, an Reißzwecken
    for (const s of [-1, 1]) for (const z of [-1, 1]) {
      g.beam([s * 3.7, 27.6, 0], [s * 6.2, 0.15, z * 4.9], 0.03, 0xd9c7a0, DRY);
      g.at(s * 6.2, 0, z * 4.9, 0, () => { spin(g, [[0.5, 0], [0.46, 0.1], [0.12, 0.16], [0.1, 0.4], [0.18, 0.44], [0, 0.46]], s * z > 0 ? C.rot : C.petrol, { seg: 14, soft: true, snow: 0.3 }); });
    }
    // Am Fuß: Stufen, Bank mit Aussicht auf bessere Zeiten
    g.box(2.2, 0.26, 0.8, 0, -0.02, 5.6, C.ziegel, { snow: 0.4 });
    g.box(2.4, 0.12, 0.6, -1.2, 0.92, 4.4, C.holz, { snow: 0.3 });
    for (const x of [-2.1, -0.3]) g.box(0.16, 0.44, 0.5, x, 0.5, 4.4, C.holzDunkel, DRY);
    for (let i = 0; i < 13; i++) icicle(g, -3.8 + i * 0.63, 28.62, 0.5, 0.25 + ((i * 7) % 5) * 0.12);
  },
  parts: [
    { name: 'saeule', at: [0, FOOTING, 0], draw: (g) => { g.snow = 0; g.cyl(0.545, 0.545, 1, 0, 0, 0, 0xd5291f, { glow: -0.42 }, 16); g.cyl(0.545, 0.545, 0.0001, 0, 1, 0, 0xd5291f, { glow: -0.42 }, 16); } },
    { name: 'kugel', at: [0, 3.7, 0], draw: (g) => { g.snow = 0; spin(g, [[0, -1.7], [0.75, -1.52], [1.35, -1], [1.68, -0.2], [1.62, 0.45], [1.2, 1.05], [0.72, 1.35], [0.545, 1.5]], 0xd5291f, { seg: 28, soft: true, glow: -0.42 }); g.ball(0.26, -0.75, 0.55, 1.35, 0xffd8cc, { glow: -0.3, sz: 0.35, ry: -0.5 }, 9); } },
    { name: 'klammer', at: [-X - HALF, ZERO, 0], draw: (g) => { g.snow = 0.2; for (const s of [-1, 1]) g.box(1.5, 0.2, 0.16, -0.2, -0.1, s * 0.42, C.holz, { ry: s * 0.09 }); pipe(g, steps(8).map((i): V3 => { const a = (i / 8) * TAU; return [-0.35, Math.sin(a) * 0.2, Math.cos(a) * 0.5]; }), 0.045, C.stahl, { seg: 5 }); } },
    { name: 'glocke', at: [5.35, ZERO + 2.66, -1.2], draw: (g) => { g.snow = 0; g.torus(0.09, 0.025, 0, -0.08, 0, C.eisen); spin(g, [[0.36, -0.72], [0.4, -0.76], [0.31, -0.55], [0.2, -0.26], [0, -0.17]], 0xe2b64c, { seg: 14, soft: true, both: true, glow: 0.06 }); g.beam([0, -0.2, 0], [0, -0.8, 0], 0.02, C.eisen); g.ball(0.07, 0, -0.82, 0, C.eisen, {}, 7); } },
  ],
  pose: ({ celsius: t, gestern, glocke = 0 }) => ({ saeule: { sy: yOf(t) - FOOTING }, klammer: { y: yOf(gestern) - ZERO }, glocke: { rz: glocke } }),
  lamps: [{ x: 0, y: 2, z: 5, r: 8, color: 0xff9a6a, power: 0.6 }],
  windows: [], signs: [], smokes: [],
};
