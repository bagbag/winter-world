import * as THREE from 'three';
import { makeRng } from '../../../core/math.ts';
import { Geo, type Opt } from '../../../view/geo.ts';
import type { Model, V3, WindowSpot } from '../../model.ts';

/** Werkzeug der Schafweide: Körper, Garn, Stecknadel, Knopf. Alles aus dem Nähkasten. */

export const C = {
  wolle: 0xefe6d3, creme: 0xe6d3a8, beere: 0x9a3048, senf: 0xd79a2b, petrol: 0x2f6e72, moos: 0x5d7d4c, flieder: 0x8b79a6, himmel: 0x7fa9c4,
  holz: 0xc99656, holzHell: 0xdfb87c, holzDunkel: 0x7d5230, stahl: 0xb4bec5, eisen: 0x33393e, messing: 0xd6a63f, gold: 0xe0b04a,
  leinen: 0xe9dfc8, filz: 0x4a4550, dunkel: 0x201b1c, papier: 0xf6eedb, tinte: 0x34506e, faden: 0xc8302a, wasser: 0x8fc3d6, warm: 0xffb868,
} as const;
/** Bleibt schneefrei */
export const DRY: Opt = { snow: 0 };
export const TAU = Math.PI * 2;

/** Ergänzt die Leerstellen eines Modells ohne Bewegung und Licht. */
export const model = <S = void>(m: Partial<Model<S>> & Pick<Model<S>, 'name' | 'area' | 'base'>): Model<S> => ({ detail: () => {}, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [], ...m });
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/* ------------------------------------------------------------- Körper */
const cache = new Map<string, THREE.BufferGeometry>();
export const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let q = cache.get(key);
  if (!q) {
    q = make();
    if (q.index) q = q.toNonIndexed();
    cache.set(key, q);
  }
  return q;
};
/** Zusammengesetztes Kleinteil, das sich als Ganzes drehen lässt. Seine Farben bleiben, Schnee und Leuchten kommen aus `o`. */
export function cast(g: Geo, key: string, draw: (q: Geo) => void, x: number, y: number, z: number, o: Opt & { k?: number } = {}): void {
  const k = o.k ?? 1;
  g.add(once(key, () => { const q = new Geo(); draw(q); return q.build(); }), x, y, z, k, k, k, 0xffffff, o);
}

export type P2 = readonly [number, number];
/** Drehkörper aus (Radius, Höhe). Außen von unten nach oben, innen von oben nach unten. `soft` rundet. */
export function turn(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number; soft?: boolean } = {}): void {
  const seg = o.seg ?? 16, soft = o.soft ?? false;
  g.add(once(`turn${seg}${soft}${JSON.stringify(p)}`, () => {
    const n = p.length - 1, pos: number[] = [], nor: number[] = [];
    const flat = Array.from({ length: n }, (_, i) => { const dr = p[i + 1]![0] - p[i]![0], dy = p[i + 1]![1] - p[i]![1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l] as const; });
    const at = (i: number, end: 0 | 1) => {
      if (!soft) return flat[i]!;
      const a = flat[Math.max(0, i + end - 1)]!, b = flat[Math.min(n - 1, i + end)]!, l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] as const;
    };
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
      const v = (e: 0 | 1, d: 0 | 1) => { const a = ((k + d) / seg) * TAU, [r, h] = p[i + e]!, m = at(i, e); pos.push(Math.sin(a) * r, h, Math.cos(a) * r); nor.push(Math.sin(a) * m[0], m[1], Math.cos(a) * m[0]); };
      if (p[i]![0] > 0) { v(0, 0); v(0, 1); v(1, 1); }
      if (p[i + 1]![0] > 0) { v(0, 0); v(1, 1); v(1, 0); }
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return b;
  }), x, y, z, 1, 1, 1, color, o);
}

export type Surface = (u: number, v: number) => V3;
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
/** Einheitsnormale einer Fläche, zeigt nach u × v. */
export function normalAt(f: Surface, u: number, v: number): V3 {
  const e = 1e-3, u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
  const a = f(u0, v), b = f(u1, v), c = f(u, v0), d = f(u, v1);
  N.crossVectors(A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), B.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]));
  if (N.lengthSq() < 1e-14) return v > 0.5 ? normalAt(f, u, v - 0.02) : normalAt(f, u, v + 0.02);
  N.normalize();
  return [N.x, N.y, N.z];
}
const hue = new THREE.Color();
/** Gebogene Fläche über (u, v) in 0…1, Schauseite u × v. `tint` färbt je Feld. `both` zeichnet auch die Rückseite, gern in anderer Farbe. */
export function surface(g: Geo, nu: number, nv: number, f: Surface, color: number, o: Opt & { tint?: (i: number, j: number) => number; both?: number | boolean; flip?: boolean; hard?: boolean } = {}): void {
  const s = o.flip ? -1 : 1, pts: V3[] = [], nrm: V3[] = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pts.push(f(i / nu, j / nv)); if (!o.hard) nrm.push(normalAt(f, i / nu, j / nv)); }
  const draw = (sign: number, tint: ((i: number, j: number) => number) | undefined, c: number) => {
    const pos: number[] = [], nor: number[] = [], col: number[] = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * row + i, q = [a, a + 1, a + row + 1, a, a + row + 1, a + row];
      if (sign < 0) q.reverse();
      hue.set(tint ? tint(i, j) : c);
      for (const k of q) { pos.push(...pts[k]!); if (!o.hard) nor.push(...nrm[k]!.map((w) => w * sign)); col.push(hue.r, hue.g, hue.b); }
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (o.hard) b.computeVertexNormals(); else b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, o);
    b.dispose();
  };
  draw(s, o.tint, color);
  if (o.both !== undefined && o.both !== false) draw(-s, o.both === true ? o.tint : undefined, o.both === true ? color : o.both);
}
/** Platte mit Umriss in xy, Dicke nach +z; `lying` legt sie hin (y des Umrisses zeigt nach −z), Oberseite bei y = depth. */
export function slab(g: Geo, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o: Opt & { lying?: boolean; holes?: readonly (readonly P2[])[] } = {}): void {
  const s = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b)));
  s.holes.push(...(o.holes ?? []).map((h) => new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))));
  const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }), b = e.index ? e.toNonIndexed() : e;
  g.add(b, x, y, z, 1, 1, 1, color, o.lying ? { ...o, rx: -Math.PI / 2 } : o);
  b.dispose();
}
export const circle = (r: number, n = 20, sx = 1, sy = 1): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r * sx, Math.sin((i / n) * TAU) * r * sy]);
/** Holzstäbchen mit runden Enden, Länge entlang y ab dem Fuß */
export function stick(g: Geo, w: number, h: number, t: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once(`stick${w}/${h}/${t}`, () => {
    const s = new THREE.Shape(), r = w / 2;
    s.absarc(0, h - r, r, 0, Math.PI, false);
    s.absarc(0, r, r, Math.PI, TAU, false);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -t / 2);
  }), x, y, z, 1, 1, 1, color, o);
}
/** Reifen um die z-Achse, sparsamer als `Geo.torus` */
export function ring(g: Geo, r: number, t: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once(`ring${(t / r).toFixed(2)}`, () => new THREE.TorusGeometry(1, t / r, 4, 14)), x, y, z, r, r, r, color, o);
}
/** Flaches Rechteck, Mitte im Ursprung, Schauseite +z */
export function tile(g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once('tile', () => new THREE.PlaneGeometry(1, 1)), x, y, z, w, h, 1, color, { snow: 0, ...o });
}
/** Flache Scheibe, Schauseite +z */
export function dot(g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt & { n?: number }): void {
  g.add(once(`dot${o?.n ?? 8}`, () => new THREE.CircleGeometry(1, o?.n ?? 8)), x, y, z, r, r, 1, color, { snow: 0, ...o });
}

/* --------------------------------------------------------------- Garn */
/** Faden durch Punkte, weich gebogen */
export function yarn(g: Geo, pts: readonly V3[], r: number, color: number, o: Opt & { n?: number; sides?: number; loop?: boolean } = {}): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), o.loop ?? false);
  const t = new THREE.TubeGeometry(curve, o.n ?? (pts.length - 1) * 4, r, o.sides ?? 4, o.loop ?? false), b = t.toNonIndexed();
  g.add(b, 0, 0, 0, 1, 1, 1, color, { snow: 0, ...o });
  t.dispose();
  b.dispose();
}
export const sag = (a: V3, b: V3, drop: number, n = 2): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
/** Büschel loser Fadenenden, z. B. dort, wo ein Bommel fehlt */
export function stub(g: Geo, x: number, y: number, z: number, k: number, colors: readonly number[], n = 5): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.4, h = k * (0.7 + 0.3 * ((i * 7) % 3) / 2);
    yarn(g, [[x, y - k * 0.1, z], [x + Math.sin(a) * k * 0.18, y + h * 0.65, z + Math.cos(a) * k * 0.18], [x + Math.sin(a) * k * 0.6, y + h * 0.75, z + Math.cos(a) * k * 0.6]], k * 0.07, colors[i % colors.length]!, { n: 4, sides: 3 });
  }
}
/** Wollknäuel: Kugel mit umlaufenden Fäden */
export function skein(g: Geo, r: number, x: number, y: number, z: number, color: number, wraps = 5): void {
  g.ball(r * 0.95, x, y, z, color, { snow: 0.2 }, 8);
  for (let i = 0; i < wraps; i++) ring(g, r * 0.93, r * 0.1, x, y, z, color, { snow: 0.2, rx: i * 1.1, ry: i * 0.75 });
}

/** Lage der Fäden eines Bommels: Richtung zum Fadenende */
export type Yarnhue = (x: number, y: number, z: number, i: number) => number;
/**
 * Bommel: dunkler Kern und viele gestutzte Fäden. Die Normalen zeigen vom Mittelpunkt weg, so bleibt er weich.
 * strands: 0 nur Kugel, sonst 3 Dreiecke je Faden.
 */
export function pompon(g: Geo, r: number, strands: number, color: Yarnhue, seed: number, o: { x?: number; y?: number; z?: number; flat?: number; fine?: number } = {}): void {
  const rnd = makeRng(seed * 7919 + 13), pos: number[] = [], nor: number[] = [], col: number[] = [], flat = o.flat ?? 1;
  const vertex = (x: number, y: number, z: number, c: THREE.Color, k: number) => { pos.push(x, y * flat, z); const l = Math.hypot(x, y, z) || 1; nor.push(x / l, y / l, z / l); col.push(c.r * k, c.g * k, c.b * k); };
  const c = new THREE.Color(), core = r * (strands ? 0.9 : 0.98);
  const ball = new THREE.SphereGeometry(core, o.fine ?? (strands ? 9 : 12), strands ? 6 : 8).toNonIndexed(), bp = ball.getAttribute('position');
  for (let i = 0; i < bp.count; i += 3) {
    const m = [0, 1, 2].map((k) => bp.getX(i + k) / 3), n = [0, 1, 2].map((k) => bp.getY(i + k) / 3), q = [0, 1, 2].map((k) => bp.getZ(i + k) / 3);
    c.set(color(m.reduce((a, b) => a + b) / core, n.reduce((a, b) => a + b) / core, q.reduce((a, b) => a + b) / core, i));
    for (let k = 0; k < 3; k++) vertex(bp.getX(i + k), bp.getY(i + k), bp.getZ(i + k), c, strands ? 0.74 : 0.95);
  }
  ball.dispose();
  const d = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(), w = r * 2.6 / Math.sqrt(strands || 1);
  for (let i = 0; i < strands; i++) {
    const y = 1 - (2 * (i + 0.5)) / strands, a = i * 2.39996 + rnd.range(-0.2, 0.2), h = Math.sqrt(1 - y * y);
    d.set(Math.cos(a) * h, y + rnd.range(-0.05, 0.05), Math.sin(a) * h).normalize();
    c.set(color(d.x, d.y, d.z, i));
    s.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
    t.crossVectors(d, s);
    const turn0 = rnd() * TAU, end = r * rnd.range(0.99, 1.07), rim = r * rnd.range(0.89, 0.92), k = rnd.range(0.95, 1.05), n = 3;
    const at = (q: number) => { const b = turn0 + (q / n) * TAU, cs = Math.cos(b) * w * 0.62, sn = Math.sin(b) * w * 0.62; return [d.x * rim + s.x * cs + t.x * sn, d.y * rim + s.y * cs + t.y * sn, d.z * rim + s.z * cs + t.z * sn] as const; };
    for (let q = 0; q < n; q++) {
      const p0 = at(q), p1 = at(q + 1);
      vertex(...p0, c, k * 0.91); vertex(...p1, c, k * 0.91); vertex(d.x * end, d.y * end, d.z * end, c, k * 1.03);
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, o.x ?? 0, o.y ?? 0, o.z ?? 0, 1, 1, 1, 0xffffff, DRY);
  b.dispose();
}

/**
 * Fell: rund mit weichen Buckeln, die Löckchen zeichnet der Werkstoff. `fein` Felder rundum, halb so viele von oben nach unten.
 * Jeder Buckel hat seine eigene Farbe; `color` bekommt seine Richtung und Nummer.
 */
export function fell(g: Geo, r: number, fein: number, color: Yarnhue, seed: number, o: { x?: number; y?: number; z?: number; flat?: number } = {}): void {
  const zahl = Math.round(fein * 2.6), locken = Array.from({ length: zahl }, (_, i): V3 => { const y = 1 - (2 * (i + 0.5)) / zahl, q = Math.sqrt(1 - y * y), a = i * 2.39996 + seed; return [Math.cos(a) * q, y, Math.sin(a) * q]; });
  const nah = (x: number, y: number, z: number): { i: number; d: number } => locken.reduce((n, [a, b, c], i) => { const d = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2; return d < n.d ? { i, d } : n; }, { i: 0, d: 9 });
  const flat = o.flat ?? 1, weit = 9 / zahl, richtung = (u: number, v: number): V3 => { const a = u * TAU, t = 0.001 + v * (Math.PI - 0.002), s = Math.sin(t); return [Math.cos(a) * s, Math.cos(t), Math.sin(a) * s]; };
  const nu = fein, nv = Math.round(fein * 0.6);
  g.at(o.x ?? 0, o.y ?? 0, o.z ?? 0, 0, () => surface(g, nu, nv, (u, v) => { const [x, y, z] = richtung(u, v), k = r * (0.9 + 0.13 * Math.sqrt(Math.max(0, 1 - nah(x, y, z).d / weit))); return [x * k, y * k * flat, z * k]; }, 0xffffff, {
    ...DRY, stuff: 'flausch', tint: (i, j) => { const { i: n } = nah(...richtung((i + 0.5) / nu, (j + 0.5) / nv)); return color(...locken[n]!, n); },
  }));
}

/* ---------------------------------------------------------- Nähkasten */
/** Stecknadel. `glow` lässt die Perle nachts glimmen. */
export function pin(g: Geo, x: number, y: number, z: number, h: number, color: number, o: { r?: number; glow?: number; rx?: number; rz?: number; fine?: number } = {}): void {
  const r = o.r ?? 0.035, rx = o.rx ?? 0, rz = o.rz ?? 0;
  const top: V3 = [x - Math.sin(rz) * h, y + Math.cos(rz) * Math.cos(rx) * h, z + Math.sin(rx) * Math.cos(rz) * h];
  g.beam([x, y - 0.12, z], top, r, C.stahl, DRY);
  g.ball(r * 3.6, ...top, color, { snow: 0.35, glow: o.glow ?? 0 }, o.fine ?? 7);
}
/** Knopf mit vier Löchern, liegt in der Drehebene um y; Mitte im Ursprung */
export const button = (g: Geo, r: number, color: number, x: number, y: number, z: number, o: Opt & { fine?: number; thread?: number } = {}): void => {
  const n = o.fine ?? 20, th = o.thread;
  cast(g, `knopf${color}/${n}/${th}`, (q) => {
    turn(q, [[0, -0.09], [0.86, -0.09], [1, -0.02], [1, 0.07], [0.93, 0.13], [0.8, 0.13], [0.7, 0.06], [0, 0.05]], 0, 0, 0, color, { seg: n });
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) for (const s of [1, -1]) dot(q, 0.12, a * 0.21, s > 0 ? 0.056 : -0.096, b * 0.21, C.dunkel, { rx: s > 0 ? -Math.PI / 2 : Math.PI / 2, n: 8 });
    if (th !== undefined) for (const s of [1, -1]) q.beam([-0.21, 0.08, s * 0.21], [0.21, 0.08, -s * 0.21], 0.05, th, DRY);
  }, x, y, z, { ...o, k: r });
};
/** Häkelnadel als Hirtenstab, Haken oben, Fuß im Ursprung */
export function crook(g: Geo, h: number, color: number, o: Opt = {}): void {
  cast(g, `haken${h}/${color}`, (q) => {
    q.cyl(0.05, 0.06, h * 0.86, 0, 0, 0, color, DRY, 7);
    q.cyl(0.075, 0.075, h * 0.16, 0, h * 0.3, 0, C.holzHell, DRY, 8);
    yarn(q, [[0, h * 0.84, 0], [0, h * 0.95, 0], [0.07, h * 1.02, 0], [0.19, h * 1.0, 0], [0.2, h * 0.92, 0]], 0.05, color, { n: 10, sides: 6 });
  }, 0, 0, 0, o);
}
/** Der rote Faden: ein Endchen Nähgarn mit Papierschild. Das Wort zeigt die Oberfläche. */
export function threadEnd(g: Geo, x: number, y: number, z: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    yarn(g, [[0, 0, 0], [0.1, -0.12, 0.05], [0.03, -0.24, 0.09], [0.1, -0.34, 0.09]], 0.014, C.faden, { n: 8 });
    g.box(0.2, 0.24, 0.012, 0.1, -0.58, 0.09, C.papier, { snow: 0, rz: 0.12 });
    g.box(0.12, 0.025, 0.02, 0.1, -0.46, 0.09, C.tinte, { snow: 0, rz: 0.12 });
  });
}
