import * as THREE from 'three';
import { t as zeige } from '../../sprache/index.ts';
import type { Geo, Opt } from '../../view/geo.ts';

/**
 * Prägeschrift der Bücherkuppen: Versalien als Geometrie. Kostet weder Textur noch Zeichenaufruf und verschwindet
 * mit den übrigen Kleinteilen in der Ferne. Buchstaben sind Linienzüge auf einem Feld der Höhe 1.
 */
type P = readonly [number, number];
type Glyph = { readonly w: number; readonly s: readonly (readonly P[])[] };
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
const dots = (x: number): P[][] => [-0.15, 0.15].map((d) => [[x + d - 0.05, 1.17], [x + d + 0.05, 1.17]]);
const O = arc(0.42, 0.5, 0.36, 0.45, 90, 450, 12), U: P[] = [[0.12, 1], [0.12, 0.35], ...arc(0.4, 0.33, 0.28, 0.28, 190, 350, 5), [0.68, 0.35], [0.68, 1]];
const A: P[][] = [[[0.04, 0], [0.4, 1], [0.76, 0]], [[0.18, 0.34], [0.62, 0.34]]];
const C = arc(0.44, 0.5, 0.36, 0.45, 45, 315, 9);
const G: Readonly<Record<string, Glyph>> = {
  A: { w: 0.8, s: A }, Ä: { w: 0.8, s: [...A, ...dots(0.4)] },
  B: { w: 0.7, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.96], [0.34, 0.96], ...arc(0.34, 0.75, 0.24, 0.21, 80, -80, 4), [0.12, 0.54]], [[0.34, 0.54], ...arc(0.36, 0.29, 0.28, 0.25, 80, -80, 4), [0.12, 0.04]]] },
  C: { w: 0.78, s: [C] },
  D: { w: 0.82, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.96], [0.32, 0.96], ...arc(0.32, 0.5, 0.42, 0.46, 75, -75, 6), [0.32, 0.04], [0.12, 0.04]]] },
  E: { w: 0.66, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.96], [0.6, 0.96]], [[0.12, 0.52], [0.5, 0.52]], [[0.12, 0.04], [0.62, 0.04]]] },
  F: { w: 0.62, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.96], [0.6, 0.96]], [[0.12, 0.52], [0.5, 0.52]]] },
  G: { w: 0.82, s: [C, [[0.7, 0.2], [0.7, 0.44], [0.48, 0.44]]] },
  H: { w: 0.82, s: [[[0.12, 0], [0.12, 1]], [[0.7, 0], [0.7, 1]], [[0.12, 0.52], [0.7, 0.52]]] },
  I: { w: 0.32, s: [[[0.16, 0], [0.16, 1]]] },
  J: { w: 0.5, s: [[[0.34, 1], [0.34, 0.25], [0.26, 0.05], [0.04, 0.05]]] },
  K: { w: 0.76, s: [[[0.12, 0], [0.12, 1]], [[0.68, 1], [0.14, 0.46]], [[0.3, 0.6], [0.72, 0]]] },
  L: { w: 0.62, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.04], [0.6, 0.04]]] },
  M: { w: 0.96, s: [[[0.1, 0], [0.16, 1], [0.48, 0.15], [0.8, 1], [0.86, 0]]] },
  N: { w: 0.82, s: [[[0.12, 0], [0.12, 1], [0.7, 0], [0.7, 1]]] },
  O: { w: 0.84, s: [O] }, Ö: { w: 0.84, s: [O, ...dots(0.42)] },
  P: { w: 0.66, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.96], [0.34, 0.96], ...arc(0.34, 0.7, 0.27, 0.26, 80, -80, 5), [0.12, 0.44]]] },
  Q: { w: 0.84, s: [O, [[0.46, 0.24], [0.8, -0.1]]] },
  R: { w: 0.74, s: [[[0.12, 0], [0.12, 1]], [[0.12, 0.96], [0.34, 0.96], ...arc(0.34, 0.72, 0.26, 0.24, 80, -80, 5), [0.12, 0.48]], [[0.36, 0.48], [0.7, 0]]] },
  S: { w: 0.64, s: [[...arc(0.32, 0.73, 0.23, 0.22, 35, 235, 6), ...arc(0.32, 0.27, 0.25, 0.23, 65, -145, 7)]] },
  T: { w: 0.72, s: [[[0.36, 0], [0.36, 0.97]], [[0.03, 0.96], [0.69, 0.96]]] },
  U: { w: 0.8, s: [U] }, Ü: { w: 0.8, s: [U, ...dots(0.4)] },
  V: { w: 0.78, s: [[[0.04, 1], [0.39, 0.02], [0.74, 1]]] },
  W: { w: 1.08, s: [[[0.04, 1], [0.3, 0.02], [0.54, 0.86], [0.78, 0.02], [1.04, 1]]] },
  X: { w: 0.76, s: [[[0.06, 1], [0.7, 0]], [[0.7, 1], [0.06, 0]]] },
  Y: { w: 0.74, s: [[[0.04, 1], [0.37, 0.5], [0.7, 1]], [[0.37, 0.5], [0.37, 0]]] },
  Z: { w: 0.7, s: [[[0.08, 0.96], [0.62, 0.96], [0.08, 0.04], [0.64, 0.04]]] },
  0: { w: 0.68, s: [arc(0.34, 0.5, 0.26, 0.45, 90, 450, 10)] }, 1: { w: 0.46, s: [[[0.06, 0.8], [0.26, 0.97], [0.26, 0]]] },
  2: { w: 0.64, s: [[...arc(0.31, 0.71, 0.23, 0.24, 160, -30, 6), [0.08, 0.04], [0.58, 0.04]]] },
  3: { w: 0.62, s: [arc(0.28, 0.74, 0.22, 0.21, 145, -80, 6), arc(0.28, 0.28, 0.26, 0.24, 80, -150, 6)] },
  4: { w: 0.68, s: [[[0.46, 0], [0.46, 1], [0.05, 0.3], [0.64, 0.3]]] },
  5: { w: 0.62, s: [[[0.54, 0.96], [0.16, 0.96], [0.12, 0.56], ...arc(0.3, 0.32, 0.26, 0.28, 110, -150, 7)]] },
  6: { w: 0.66, s: [[[0.5, 0.95], [0.2, 0.68], ...arc(0.33, 0.29, 0.24, 0.25, 160, -200, 9)]] },
  7: { w: 0.62, s: [[[0.06, 0.96], [0.56, 0.96], [0.22, 0]]] },
  8: { w: 0.64, s: [arc(0.32, 0.74, 0.2, 0.21, 90, 450, 8), arc(0.32, 0.28, 0.25, 0.24, 90, 450, 8)] },
  9: { w: 0.66, s: [[[0.16, 0.05], [0.46, 0.32], ...arc(0.33, 0.71, 0.24, 0.25, -20, 340, 9)]] },
  '.': { w: 0.3, s: [[[0.15, 0], [0.15, 0.14]]] }, ',': { w: 0.3, s: [[[0.19, 0.14], [0.09, -0.14]]] },
  ':': { w: 0.3, s: [[[0.15, 0.08], [0.15, 0.22]], [[0.15, 0.6], [0.15, 0.74]]] },
  '!': { w: 0.32, s: [[[0.16, 0.99], [0.16, 0.3]], [[0.16, 0.01], [0.16, 0.14]]] },
  '?': { w: 0.56, s: [[...arc(0.27, 0.74, 0.21, 0.22, 160, -60, 6), [0.27, 0.28]], [[0.27, 0.01], [0.27, 0.14]]] },
  '’': { w: 0.26, s: [[[0.16, 1], [0.1, 0.78]]] },
  '–': { w: 0.7, s: [[[0.08, 0.45], [0.62, 0.45]]] }, '-': { w: 0.44, s: [[[0.06, 0.45], [0.38, 0.45]]] }, ' ': { w: 0.36, s: [] },
};
const GAP = 0.1, LINE = 1.5;
const glyphs = (t: string): Glyph[] => [...t.replaceAll('ß', 'ss').toUpperCase()].map((c) => {
  const q = G[c];
  if (!q) throw new Error(`Prägeschrift kennt kein „${c}“ in „${t}“`);
  return q;
});
/** Breite einer Zeile, wenn die Versalien 1 hoch sind */
export const widthOf = (t: string): number => glyphs(t).reduce((a, q) => a + q.w + GAP, -GAP);

/** Breitfeder mit schräger Haltung: Senkrechte kräftig, Waagerechte fein, dazu Serifen an geraden Enden. */
function stroke(out: number[], line: readonly P[], ox: number, oy: number, ends: readonly [boolean, boolean] = [true, true]): void {
  // An spitzen Knicken (N, M, V) neu ansetzen, sonst wird der Strich dort zu dünn.
  const knick = line.findIndex((b, i) => {
    const a = line[i - 1], c = line[i + 1];
    return a && c && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0.1 * Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]);
  });
  if (knick > 0) {
    stroke(out, line.slice(0, knick + 1), ox, oy, [ends[0], false]);
    stroke(out, line.slice(knick), ox, oy, [false, ends[1]]);
    return;
  }
  const n = line.length, side: [P, P][] = [];
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)]!, b = line[i]!, c = line[Math.min(n - 1, i + 1)]!;
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    let tx = (b[0] - a[0]) / l1 + (c[0] - b[0]) / l2, ty = (b[1] - a[1]) / l1 + (c[1] - b[1]) / l2;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    const half = (0.055 + 0.1 * Math.abs(ty * 0.92 - tx * 0.39)) / 2 / Math.max(l / 2, i > 0 && i < n - 1 ? 0.55 : 1);
    side.push([[b[0] - ty * half, b[1] + tx * half], [b[0] + ty * half, b[1] - tx * half]]);
  }
  const v = (p: P) => out.push(p[0] + ox, p[1] + oy, 0);
  for (let i = 1; i < n; i++) {
    const [a, b] = side[i - 1]!, [c, d] = side[i]!;
    v(b); v(d); v(c); v(b); v(c); v(a);
  }
  for (const [e, f, frei] of [[line[0]!, line[1]!, ends[0]], [line[n - 1]!, line[n - 2]!, ends[1]]] as const) {
    if (!frei || (e[1] !== 0 && e[1] !== 1) || Math.abs(e[0] - f[0]) > 0.9 * Math.abs(e[1] - f[1]) || Math.abs(e[1] - f[1]) < 0.3) continue;
    const y0 = e[1] ? 0.955 : 0, y1 = y0 + 0.045, x0 = e[0] - 0.13, x1 = e[0] + 0.13;
    for (const p of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]] as const) v(p);
  }
}

export type Druck = Opt & {
  /** Höhe der Versalien; schrumpft, bis die Zeile in `breite` passt */
  readonly groesse: number; readonly breite?: number;
  /** steht: lesbar von +z. liegt: lesbar von oben, Kopf nach −z */
  readonly lage?: 'steht' | 'liegt';
  /** Höhe über y an der Stelle x: So folgt liegende Schrift einer gewölbten Seite. */
  readonly grund?: (x: number) => number;
};
/**
 * Prägt einen Text, übersetzt. Gehört in `schrift` eines Modells oder in `Site.schrift`, sonst bleibt er beim Sprachwechsel stehen.
 * Zeilen mit \n trennen. (x, y, z) ist die Mitte der Fläche.
 */
export const druck = (g: Geo, text: string, x: number, y: number, z: number, color: number, o: Druck): void => praege(g, zeige(text), x, y, z, color, o);
/** Wie `druck`, ein- oder zweizeilig, je nachdem, was größer wird. Ohne `groesse` füllt der Text die Höhe. */
export function titel(g: Geo, text: string, x: number, y: number, z: number, color: number, { hoehe, groesse, ...o }: Omit<Druck, 'groesse' | 'breite'> & { readonly breite: number; readonly hoehe: number; readonly groesse?: number }): void {
  const satz = umbruch(zeige(text), o.breite, hoehe);
  praege(g, satz, x, y, z, color, { ...o, groesse: groesse ?? hoehe / (satz.includes('\n') ? 2.5 : 1) });
}
export function praege(g: Geo, text: string, x: number, y: number, z: number, color: number, o: Druck): void {
  const lines = text.split('\n'), widest = Math.max(...lines.map(widthOf)), size = Math.min(o.groesse, (o.breite ?? Infinity) / widest);
  const pos: number[] = [];
  lines.forEach((t, i) => {
    let px = -widthOf(t) / 2;
    const py = ((lines.length - 1) / 2 - i) * LINE - 0.5;
    for (const q of glyphs(t)) {
      for (const s of q.s) stroke(pos, s, px, py);
      px += q.w + GAP;
    }
  });
  const { grund } = o;
  if (grund) for (let i = 0; i < pos.length; i += 3) pos[i + 2] = grund(x + pos[i]! * size);
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.computeVertexNormals();
  g.add(b, x, y, z, size, size, 1, color, { snow: 0, ...o, ...(o.lage === 'liegt' ? { rx: -Math.PI / 2 } : {}) });
}
/** Setzt einen Titel ein- oder zweizeilig, je nachdem, was größer wird. */
function umbruch(t: string, breite: number, hoehe: number): string {
  if (t.includes('\n')) return t;
  const one = Math.min(hoehe, breite / widthOf(t));
  let best = t, top = one * 1.15;
  for (let i = t.indexOf(' '); i > 0; i = t.indexOf(' ', i + 1)) {
    const a = t.slice(0, i), b = t.slice(i + 1), k = Math.min(hoehe / 2.5, breite / Math.max(widthOf(a), widthOf(b)));
    if (k > top) { top = k; best = `${a}\n${b}`; }
  }
  return best;
}
