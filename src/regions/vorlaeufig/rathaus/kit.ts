import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import { Geo, type Opt } from '../../../view/geo.ts';
import type { Aufschrift, SignOpts } from '../../../view/material.ts';
import { WARE, type LampSpot, type SignSpot, type V3 } from '../../model.ts';

/** Werkstoffe und Kleinteile von Vorläufig: Pappe, Leisten, Klebeband, Bleistift, Stecknadeln. */

export { WARE } from '../../model.ts';
export type { Model, Part, Pose, V3 } from '../../model.ts';

export const C = {
  pappe: 0xb68a58, pappeHell: 0xcba474, pappeDunkel: 0x86613a, leiste: 0xd9b27c, leisteDunkel: 0xa87c4a, band: 0xe9d59a, papier: 0xf4ecd9, blau: 0x3f78b8,
  putz: 0xe5946c, putzHell: 0xf0ab84, stuck: 0xfaf0dc, gold: 0xdba63c, kupfer: 0x5fae94, kupferDunkel: 0x3f8672, blei: 0x4b4b55, sockel: 0xa39a92,
  stahl: 0xb7c0c7, eisen: 0x3a4148, samt: 0x9c2430, teppich: 0xb93038, warm: 0xffb964, dunkel: 0x241b18, leim: 0xf2d892,
} as const;
/** Nichts bleibt liegen. */
export const DRY: Opt = { snow: 0 };
export const WARES = [WARE.holz, WARE.band, WARE.papier, WARE.mehl, WARE.glas, WARE.salz] as const;

/* -------------------------------------------------------------- Flächen */
export type P2 = readonly [x: number, y: number];
const shape = (p: readonly P2[], holes: readonly (readonly P2[])[]): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
const plain = (g: THREE.BufferGeometry): THREE.BufferGeometry => (g.index ? g.toNonIndexed() : g);
export const mirror = (p: readonly P2[]): P2[] => p.map(([x, y]) => [-x, y] as const).reverse();
export const circle = (r: number, x = 0, y = 0, n = 20): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
export const rect = (x: number, y: number, w: number, h: number): P2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
/** Öffnung mit Rundbogen; `y` ist die Brüstung, `h` die Höhe bis zum Scheitel */
export const arch = (x: number, y: number, w: number, h: number, n = 9): P2[] => [[x - w / 2, y], [x + w / 2, y], ...Array.from({ length: n + 1 }, (_, i): P2 => [x + Math.cos((i / n) * Math.PI) * (w / 2), y + h - w / 2 + Math.sin((i / n) * Math.PI) * (w / 2)])];
/** Platte mit Umriss in der xy-Ebene, Dicke nach +z */
export function slab(g: Geo, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o?: Opt, holes: readonly (readonly P2[])[] = []): void {
  g.add(plain(new THREE.ExtrudeGeometry(shape(p, holes), { depth, bevelEnabled: false, curveSegments: 1 })), x, y, z, 1, 1, 1, color, o);
}
/** Aufdruck mit Umriss, Schauseite +z */
export function flat(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o: Opt = {}, holes: readonly (readonly P2[])[] = []): void {
  g.add(plain(new THREE.ShapeGeometry(shape(p, holes), 1)), x, y, z, 1, 1, 1, color, { snow: 0, ...o });
}
/** Gebogene Fläche über (u, v) in 0…1, von beiden Seiten sichtbar, wenn nicht `one`. Schauseite ist u × v. */
export function sheet(g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, color: number, o: Opt & { one?: boolean; tint?: (u: number, v: number) => number } = {}): void {
  const make = (flip: boolean): THREE.BufferGeometry => {
    const b = new THREE.BufferGeometry(), pos: number[] = [], col: number[] = [], idx: number[] = [], row = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      pos.push(...at(i / nu, j / nv));
      const c = o.tint?.(i / nu, j / nv) ?? 1;
      col.push(c, c, c);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * row + i, q = [a, a + 1, a + row + 1, a, a + row + 1, a + row];
      idx.push(...(flip ? q.reverse() : q));
    }
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    b.setIndex(idx);
    b.computeVertexNormals();
    return b.toNonIndexed();
  };
  g.add(make(false), 0, 0, 0, 1, 1, 1, color, o);
  if (!o.one) g.add(make(true), 0, 0, 0, 1, 1, 1, color, o);
}
/** Drehkörper. Profil außen von unten nach oben, innen von oben nach unten; `soft` rundet die Kanten. */
export function turn(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number; soft?: boolean } = {}): void {
  const seg = o.seg ?? 16, n = p.length - 1, pos: number[] = [], nor: number[] = [];
  const face = Array.from({ length: n }, (_, i): P2 => {
    const dr = p[i + 1]![0] - p[i]![0], dy = p[i + 1]![1] - p[i]![1], l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  const normal = (i: number, end: 0 | 1): P2 => {
    if (!o.soft) return face[i]!;
    const a = face[Math.max(0, i + end - 1)]!, b = face[Math.min(n - 1, i + end)]!, l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
    const v = (e: 0 | 1, d: 0 | 1): void => {
      const a = ((k + d) / seg) * TAU, [r, h] = p[i + e]!, m = normal(i, e);
      pos.push(Math.sin(a) * r, h, Math.cos(a) * r);
      nor.push(Math.sin(a) * m[0], m[1], Math.cos(a) * m[0]);
    };
    if (p[i]![0] > 0) { v(0, 0); v(0, 1); v(1, 1); }
    if (p[i + 1]![0] > 0) { v(0, 0); v(1, 1); v(1, 0); }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.add(b, x, y, z, 1, 1, 1, color, o);
}

/** Zeichnet etwas als Ganzes geneigt. Schnee und Leuchten gelten dann einheitlich. */
export function leaning(g: Geo, y: number, o: Opt, draw: (g: Geo) => void): void {
  const t = new Geo();
  draw(t);
  g.add(t.build(), 0, y, 0, 1, 1, 1, 0xffffff, o);
}

/* -------------------------------------------------------------- Stäbe */
const along = (a: V3, b: V3): { l: number; m: V3; o: Opt } => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  return { l, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], o: { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) } };
};
/** Darunter genügen drei Seiten ohne Deckel. */
const THIN = 0.03;
/** Kantiger Stab von a (Radius r) nach b (Radius r1) */
export function rod(g: Geo, a: V3, b: V3, r: number, color: number, o: Opt & { n?: number; r1?: number } = {}): void {
  const { l, m, o: t } = along(a, b);
  const q = new THREE.CylinderGeometry(o.r1 ?? r, r, l, o.n ?? 6, 1, r < THIN).rotateX(Math.PI / 2).toNonIndexed();
  q.computeVertexNormals();
  g.add(q, m[0], m[1], m[2], 1, 1, 1, color, { ...o, ...t });
}
/** Leiste von a nach b, `w` breit, `t` dick */
export function lath(g: Geo, a: V3, b: V3, w: number, t: number, color: number = C.leiste, o: Opt = {}): void {
  const q = along(a, b);
  g.box(w, t, q.l, q.m[0], q.m[1] - t / 2, q.m[2], color, { ...o, ...q.o });
}
export function line(g: Geo, pts: readonly V3[], r: number, color: number, o: Opt = DRY): void {
  for (let i = 1; i < pts.length; i++) if (r < THIN) rod(g, pts[i - 1]!, pts[i]!, r, color, { ...o, n: 3 }); else g.beam(pts[i - 1]!, pts[i]!, r, color, o);
}
/** Durchhängende Leine */
export const sag = (a: V3, b: V3, drop: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
/** Bleistift: Radiergummi bei a, Spitze bei b */
export function pencil(g: Geo, a: V3, b: V3, r: number, color: number, o: Opt = DRY): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const p = (d: number): V3 => [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l, a[2] + ((b[2] - a[2]) * d) / l];
  rod(g, a, p(r * 1.5), r * 0.92, WARE.salz, { ...o, n: 10 });
  rod(g, p(r * 1.5), p(r * 3), r * 1.04, C.gold, { ...o, n: 10 });
  rod(g, p(r * 3), p(l - r * 4), r, color, o);
  rod(g, p(l - r * 4), p(l - r * 1.3), r, 0xe9c893, { ...o, r1: r * 0.34 });
  rod(g, p(l - r * 1.3), b, r * 0.34, C.blei, { ...o, r1: r * 0.03 });
}

/* ---------------------------------------------------------- Kleinteile */
/** Streifen Klebeband mit gezackten Enden, Schauseite +z vor `ry`, `rx`; `rz` dreht in der Fläche */
export function tape(g: Geo, x: number, y: number, z: number, l: number, w: number, o: Opt = {}): void {
  const h = w / 2, k = w * 0.16, end = (s: number): P2[] => [-1, -0.5, 0, 0.5, 1].map((t, i) => [s * (l / 2 + (i % 2 ? k : 0)), s * t * h] as const);
  slab(g, [...end(1), ...end(-1)], 0.014, x, y, z, C.band, { snow: 0, ...o });
}
/** Zwei Streifen über Kreuz */
export function cross(g: Geo, x: number, y: number, z: number, l: number, o: Opt = {}): void {
  const s = Math.cos(o.ry ?? 0), t = Math.sin(o.ry ?? 0), a = o.rz ?? 0;
  tape(g, x, y, z, l, l * 0.24, { ...o, rz: a + 0.75 });
  tape(g, x + t * 0.015, y, z + s * 0.015, l, l * 0.24, { ...o, rz: a - 0.75 });
}
/** Stecknadel als Pfosten */
export function pin(g: Geo, x: number, y: number, z: number, h: number, color: number, r = 0.035): void {
  g.cyl(r, r, h, x, y, z, C.stahl, DRY, 6);
  g.ball(r * 3.3, x, y + h, z, color, { snow: 0.3 }, 6);
}
/** Lichterkette; Draht und Birnen */
export function lights(g: Geo, pts: readonly V3[], r = 0.075, glow = 2.6): void {
  line(g, pts, 0.017, C.dunkel);
  for (const p of pts.slice(1, -1)) g.ball(r, p[0], p[1] - r * 0.7, p[2], C.warm, { glow, snow: 0 }, 5);
}
/** Glühbirne im Marmeladenglas */
export function jarLamp(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.at(x, y, z, 0, () => {
    g.cyl(0.17, 0.17, 0.09, 0, 0.3, 0, C.eisen, { snow: 0.6 }, 8);
    g.cyl(0.19, 0.17, 0.3, 0, 0, 0, 0xffd18c, { glow: 2.1, snow: 0 }, 8);
  }, k);
}
/** Wimpelkette aus Papierresten in den Warenfarben; Wimpel hängen quer zur Leine */
export function bunting(g: Geo, a: V3, b: V3, drop: number, n: number, shift = 0): void {
  const p = sag(a, b, drop, n), ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  line(g, p, 0.018, C.papier);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = p[i]!, [u, v, w] = p[i + 1]!, m = 0.17;
    if ((i + shift) % 7 === 5) continue;
    slab(g, [[-m, 0], [0, -0.42], [m, 0]], 0.012, (x + u) / 2, (y + v) / 2, (z + w) / 2, WARES[(i + shift) % 6]!, { ry, snow: 0, rz: Math.atan2(v - y, Math.hypot(u - x, w - z)) });
  }
}
/** Pappkarton mit Wellkante, Klebestreifen und Griffloch; Boden bei y */
export function carton(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, color: number = C.pappe, near = true): void {
  g.at(x, y, z, ry, () => {
    g.box(w, h, d, 0, 0, 0, color, { snow: 0.45 });
    if (!near) return;
    g.box(w * 0.98, 0.012, 0.16, 0, h, 0, C.band, DRY);
    for (const s of [-1, 1]) {
      g.box(0.012, h * 0.35 - 0.005, 0.16, s * (w / 2), h * 0.65, 0, C.band, DRY);
      g.box(w * 0.3, 0.07, 0.014, 0, h * 0.68, s * (d / 2), C.pappeDunkel, DRY);
    }
  });
}
/** Papierschild am roten Faden, Schildmitte bei y; das Wort gehört zum Satz aus fünfzehn Teilen */
export function thread(g: Geo, x: number, y: number, z: number): void {
  line(g, [[x - 0.5, y + 0.62, z - 0.06], [x - 0.3, y + 0.42, z + 0.05], [x - 0.42, y + 0.3, z + 0.08], [x - 0.12, y + 0.34, z + 0.05], [x, y + 0.13, z + 0.01]], 0.02, WARE.band);
  g.box(0.52, 0.27, 0.02, x, y - 0.135, z - 0.012, C.papier, DRY);
}

/* ------------------------------------------------------ Schild und Licht */
const HAND: SignOpts = { bg: '#f4ecd9', fg: '#3f3f4a', border: '', font: '"Old Standard TT", serif', lamp: 2 };
/** Tafel mit Pappe dahinter; `hand` ist mit Bleistift auf Papier geschrieben */
export const plate = (text: Aufschrift, x: number, y: number, z: number, ry: number, w: number, h: number, o: SignOpts | 'hand' = 'hand'): SignSpot => ({ text, w, h, o: { px: Math.min(260, Math.round(520 / w)), ...(o === 'hand' ? HAND : o) }, at: [x, y, z], ry });
export const board = (g: Geo, s: SignSpot, color: number = C.pappeHell, m = 0.08): void => {
  g.at(s.at[0], s.at[1], s.at[2], s.ry, () => void g.box(s.w + m * 2, s.h + m * 2, 0.05, 0, -s.h / 2 - m, -0.035, color, { snow: 0.3 }));
};
export const lamp = (x: number, y: number, z: number, r: number, power = 0.7, color: number = C.warm): LampSpot => ({ x, y, z, r, color, power });
