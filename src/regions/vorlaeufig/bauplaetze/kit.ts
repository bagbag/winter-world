import * as THREE from 'three';
import { makeRng } from '../../../core/math.ts';
import { t } from '../../../sprache/index.ts';
import type { Geo, Opt } from '../../../view/geo.ts';

/** Werkzeugkasten der Bauplätze: Bleistiftstriche, Handschrift, Plattenware. */

export const C = {
  graphit: 0x3b3e46, graphitHell: 0x7b7a7a, pappe: 0xaaa69d, pappeDunkel: 0x86827a, rahmen: 0x8f999e, leiste: 0xf0b93a, leisteDunkel: 0xc99228,
  holz: 0xc79a62, holzDunkel: 0x86592f, dunkel: 0x1c1a1c, stahl: 0xb9c2c8, eisen: 0x3a4046, messing: 0xd9a441, papier: 0xf3ead6, kreppband: 0x5f93c9,
  schnee: 0xe8eef6, lack: 0xe2702a, lackDunkel: 0x8c3b17, spitze: 0xe6c48f, gummi: 0xe9a7a0, gummiBlau: 0x4d6fa3, leim: 0xf4f1e6, warm: 0xffbf73, faden: 0xc8302a,
} as const;
export const DRY: Opt = { snow: 0 };
export type P2 = readonly [number, number];

/* --------------------------------------------------------------- Platten */
export function slab(p: readonly P2[], depth: number, holes: readonly (readonly P2[])[] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  return g.index ? g.toNonIndexed() : g;
}
export const rect = (x: number, y: number, w: number, h: number): P2[] => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
export const circle = (r: number, x = 0, y = 0, n = 16): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
/** Drehkörper aus (Radius, Höhe), von unten nach oben */
export const lathe = (p: readonly P2[], seg: number): THREE.BufferGeometry => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg).toNonIndexed();
export function tube(p: readonly (readonly [number, number, number])[], r: number, steps: number, seg = 6): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v)), false, 'catmullrom', 0.5), steps, r, seg).toNonIndexed();
}
const hoops = new Map<string, THREE.BufferGeometry>();
/** Schlichter Ring für kleine Teile, ein Drittel der Dreiecke von `Geo.torus` */
export function hoop(g: Geo, r: number, tube: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  const key = (tube / r).toFixed(2);
  let t = hoops.get(key);
  if (!t) hoops.set(key, (t = new THREE.TorusGeometry(1, tube / r, 4, 11).toNonIndexed()));
  g.add(t, x, y, z, r, r, r, color, o);
}
const buttonShape = lathe([[0, -0.15], [0.9, -0.15], [1, -0.05], [1, 0.12], [0.9, 0.2], [0.72, 0.12], [0, 0.12]], 14);
/** Knopf mit vier Löchern, Achse entlang z, Schauseite nach außen (Vorzeichen von z) */
export function button(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
  const s = z < 0 ? -1 : 1;
  g.add(buttonShape, x, y, z, r, r, r, color, { ...o, snow: 0, rx: s * (Math.PI / 2) });
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(r * 0.2, r * 0.2, 0.02, x + a * r * 0.24, y + b * r * 0.24 - r * 0.1, z + s * (r * 0.12 + 0.006), C.dunkel, { ...o, snow: 0 });
}
/** Stecknadel, Kopf oben */
export function pin(g: Geo, x: number, z: number, h: number, color: number, r = 0.13, glow = 0): void {
  g.beam([x, 0, z], [x, h, z], 0.025, C.stahl, DRY);
  g.ball(r, x, h, z, color, { snow: 0.3, glow }, 7);
}
/** Holzwäscheklammer: Maul unten bei y = 0, steht in der xy-Ebene */
export function peg(g: Geo, k = 1): void {
  for (const s of [-1, 1]) {
    g.box(0.1 * k, 0.95 * k, 0.16 * k, s * 0.09 * k, 0, 0, C.holz, { snow: 0, rz: -s * 0.12 });
    g.box(0.05 * k, 0.4 * k, 0.17 * k, s * 0.17 * k, 0.55 * k, 0, C.holzDunkel, { snow: 0, rz: -s * 0.12 });
  }
  hoop(g, 0.1 * k, 0.03 * k, 0, 0.42 * k, 0, C.stahl, { snow: 0, ry: Math.PI / 2 });
}

/* ------------------------------------------------------------- Bleistift */
const quad = new THREE.PlaneGeometry(1, 1).toNonIndexed();
/** Zeichenfläche: liegend auf der Platte (Oben zeigt nach −z) oder stehend mit Blick nach +z */
export type Sheet = { readonly lying: boolean; readonly level: number; readonly color?: number };
export const PLATE: Sheet = { lying: true, level: 0.03 };
export const board = (z: number, color?: number): Sheet => ({ lying: false, level: z, color });
/** Ein gerader Strich. Auf der Platte ist die zweite Zahl z, auf Tafeln y. */
export function stroke(g: Geo, a: P2, b: P2, w: number, s: Sheet = PLATE, color = s.color ?? C.graphit): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) + w * 0.6, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
  if (s.lying) g.add(quad, x, s.level, y, l, w, 1, color, { snow: 0, rx: -Math.PI / 2, ry: -Math.atan2(dy, dx) });
  else g.add(quad, x, y, s.level, l, w, 1, color, { snow: 0, rz: Math.atan2(dy, dx) });
}
export type Hand = { readonly w?: number; readonly seed?: number; readonly over?: number; readonly dash?: number; readonly double?: number; readonly color?: number; readonly sheet?: Sheet };
/** Linienzug von Hand: leicht zittrig, an den Ecken übergezogen. */
export function pencil(g: Geo, p: readonly P2[], o: Hand = {}): void {
  const w = o.w ?? 0.12, rnd = makeRng(o.seed ?? 7), over = o.over ?? w * 2, sheet = o.sheet ?? PLATE;
  for (let pass = 0; pass < (o.double ? 2 : 1); pass++)
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1]!, b = p[i]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, off = pass * (o.double ?? 0);
      const n = Math.max(1, o.dash ? Math.round(l / (o.dash * 1.8)) : Math.round(l / 4));
      const at = (t: number, j: number): P2 => [a[0] + ux * t - uy * (off + j), a[1] + uy * t + ux * (off + j)];
      let j = rnd.range(-0.25, 0.25) * w;
      for (let k = 0; k < n; k++) {
        const f = -over + (k / n) * (l + 2 * over), e = f + ((l + 2 * over) / n) * (o.dash ? 0.55 : 1), j2 = rnd.range(-0.3, 0.3) * w;
        stroke(g, at(f, j), at(e, j2), w * rnd.range(0.85, 1.1), pass ? { ...sheet, level: sheet.level - 0.01 } : sheet, o.color ?? (pass ? C.graphitHell : C.graphit));
        j = j2;
      }
    }
}
export function ring(g: Geo, x: number, y: number, r: number, o: Hand & { n?: number; from?: number; to?: number } = {}): void {
  const n = o.n ?? 18, f = o.from ?? 0, t = o.to ?? Math.PI * 2;
  const at = (i: number): P2 => [x + Math.cos(f + ((t - f) * i) / n) * r, y + Math.sin(f + ((t - f) * i) / n) * r];
  for (let i = 0; i < n; i++) stroke(g, at(i), at(i + 1), o.w ?? 0.1, o.sheet, o.color);
}
/** Maßkette mit Pfeilen */
export function measure(g: Geo, a: P2, b: P2, w: number, s: Sheet = PLATE): void {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), k = w * 5;
  stroke(g, a, b, w, s);
  for (const [p, d] of [[a, 0], [b, Math.PI]] as const) for (const q of [-0.4, 0.4]) stroke(g, p, [p[0] + Math.cos(t + d + q) * k, p[1] + Math.sin(t + d + q) * k], w, s);
}

/** Einstrichschrift, je Zeichen Linienzüge aus Ziffernpaaren auf einem Gitter 4 × 6 */
const GLYPH: Record<string, string> = {
  A: '002640 1232', B: '00063645443303 3342413000', C: '4536160501103041', D: '00062644422000', E: '46060040 0333', F: '460600 0333', G: '45361605011030414323', H: '0006 4046 0343', I: '2026', J: '4641301001',
  K: '0006 460340', L: '060040', M: '0006234640', N: '00064046', O: '160501103041453616', P: '00063645443303', Q: '160501103041453616 2240', R: '00063645443303 2340', S: '453616050413334241301001', T: '0646 2620', U: '060110304146', V: '062046', W: '0610233046',
  X: '0046 0640', Y: '062346 2320', Z: '06460040', Ä: '002640 1232 0727 2747', Ü: '060110304146 1718 3738', Ö: '160501103041453616 1718 3738',
  0: '160501103041453616', 1: '142620', 2: '05163645440040', 3: '0516364544334241301001 1333', 4: '30360242', 5: '460604344341301001', 6: '4536160501103041423303', 7: '064610', 8: '160504133344453616 1302011030414233', 9: '0110304145361605041343',
  ',': '1100', '.': '1121', '-': '1333', '?': '05163645443322 2021', '!': '2622 2120', '/': '0046', '’': '2624', '(': '362430', ')': '162410', '=': '0242 0444',
};
/** Handschrift, übersetzt. Gehört in `schrift` eines Modells oder Teils, sonst bleibt sie beim Sprachwechsel stehen. (x, y) ist die Mitte der Grundlinie, `size` die Höhe der Großbuchstaben. */
export function write(g: Geo, deutsch: string, x: number, y: number, size: number, o: { w?: number; sheet?: Sheet; turn?: number; color?: number } = {}): void {
  const text = t(deutsch).toLocaleUpperCase('de'), s = o.sheet ?? PLATE, k = size / 6, step = 5.4 * k, turn = o.turn ?? 0, c = Math.cos(turn), d = Math.sin(turn), up = s.lying ? -1 : 1, x0 = -((text.length - 1) * step + 4 * k) / 2;
  [...text].forEach((ch, i) => {
    if (ch === ' ') return;
    const lines = GLYPH[ch];
    if (!lines) throw new Error(`Handschrift kennt kein „${ch}“ in „${text}“`);
    for (const line of lines.split(' ')) {
      const p: P2[] = [];
      for (let q = 0; q + 1 < line.length; q += 2) {
        const u = x0 + i * step + Number(line[q]) * k, v = (Number(line[q + 1]) * k + ((i * 7) % 3) * k * 0.12) * up;
        p.push([x + u * c - v * d, y + u * d + v * c]);
      }
      for (let q = 1; q < p.length; q++) stroke(g, p[q - 1]!, p[q]!, o.w ?? size * 0.13, s, o.color ?? s.color ?? C.graphit);
    }
  });
}
