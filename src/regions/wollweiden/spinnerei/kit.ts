import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { SignOpts } from '../../../view/material.ts';
import { WARE, type LampSpot, type Model, type SignSpot, type V3, type WindowSpot } from '../../model.ts';

/*
 * Baukasten für Masche: Gestricktes, Garn, Spulen, Knöpfe.
 * Alles Gestrickte entsteht mit `knit` aus denselben Maschen, egal ob Dach, Mütze, Handschuh oder Schal.
 */
export { WARE } from '../../model.ts';
export type { Model, Part, Pose, V3 } from '../../model.ts';

/** Zustand des Areals. Alle Modelle lesen daraus, keines merkt sich etwas. */
export type Masche = {
  /** Sekunden, treibt Leinen und Brunnen */
  readonly t: number;
  /** 0 bis 1 */
  readonly wind: number;
  /** Winkel des großen Rads im Bogenmaß; steht er still, wird nicht gesponnen */
  readonly rad: number;
  /** Sekunden, die im Kessel „Vielleicht blau“ gerührt wurde */
  readonly rühr: number;
  /** Vorrat Band aus K1, 0 bis 1 */
  readonly band: number;
  /** Mutter Masche sitzt auf der Bank */
  readonly da: boolean;
  /** Der Bommel der ersten Mütze weidet gerade */
  readonly bommelLos: boolean;
};

export const C = {
  putz: 0xecdfc2, putzInnen: 0xd9b98a, holz: 0xb9793e, holzHell: 0xdaa765, balken: 0x67432d, dunkel: 0x33231c, stein: 0x8a837b,
  petrol: 0x2c5a63, petrolHell: 0x5e98a0, senf: 0xdda236, creme: 0xf3e8d0, ziegel: 0xa8382f, pflaume: 0x74415f, moos: 0x6d8a4c, rosa: 0xdb8c98, himmel: 0x86b7cc,
  stahl: 0xb7c1c7, eisen: 0x3a4146, messing: 0xd8a548, warm: 0xffc277, haut: 0xe8b48c,
} as const;
export const WOLLE = [WARE.band, C.senf, C.petrol, C.creme, C.moos, C.pflaume, C.himmel, C.rosa] as const;
export const DRY: Opt = { snow: 0 };
const nothing = (): void => {};

export const model = (m: Partial<Model<Masche>> & Pick<Model<Masche>, 'name' | 'area' | 'base'>): Model<Masche> => ({ detail: nothing, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [], ...m });
export const lamp = (x: number, y: number, z: number, r: number, power = 0.7, color = 0xffb066): LampSpot => ({ x, y, z, r, power, color });
export const pane = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });
export const plate = (text: string, x: number, y: number, z: number, ry: number, w: number, h: number, o?: SignOpts): SignSpot => ({ text, w, h, at: [x, y, z], ry, ...(o ? { o } : {}) });
/** Fester Zufall 0 bis 1 */
export const rnd = (a: number, b = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7 + 4.7) * 43758.5453; return s - Math.floor(s); };
const TAU = Math.PI * 2;

/* ------------------------------------------------------------ Flächen */
type Surface = (u: number, v: number) => V3;
const tinted = (pos: number[], nor: number[] | null, col: number[]): THREE.BufferGeometry => {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return b;
};
/** Glatte Haut über (u, v) in 0…1, Schauseite u × v. `loop` schließt die Naht in u. */
export function skin(g: Geo, nu: number, nv: number, at: Surface, color: number, o: Opt & { loop?: boolean; both?: boolean } = {}): void {
  const p = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i; idx.push(a, a + 1, a + row + 1, a, a + row + 1, a + row); }
  p.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  p.setIndex(idx);
  p.computeVertexNormals();
  const n = p.getAttribute('normal') as THREE.BufferAttribute;
  if (o.loop) for (let j = 0; j <= nv; j++) {
    const a = j * row, b = a + nu, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  const f = p.toNonIndexed();
  g.add(f, 0, 0, 0, 1, 1, 1, color, o);
  if (!o.both) return;
  const q = f.clone();
  for (const [name, s] of [['position', 1], ['normal', -1]] as const) {
    const a = f.getAttribute(name), b = q.getAttribute(name) as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { const k = a.count - 1 - i; b.setXYZ(i, s * a.getX(k), s * a.getY(k), s * a.getZ(k)); }
  }
  g.add(q, 0, 0, 0, 1, 1, 1, color, o);
}

/** Farbe der Masche in Spalte c, Reihe r */
export type Pattern = (c: number, r: number) => number;
/**
 * Strickfläche mit nu × nv Maschen, Schauseite u × v, Reihen wachsen mit v.
 * 'grund' färbt die Fläche je Masche, 'maschen' legt die V-förmigen Garnbögen darauf.
 */
export function knit(g: Geo, nu: number, nv: number, at: Surface, pattern: Pattern, layer: 'grund' | 'maschen', o: Opt & { lift?: number } = {}): void {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  const grid: V3[] = [];
  for (let r = 0; r <= nv; r++) for (let i = 0; i <= nu; i++) grid.push(at(i / nu, r / nv));
  const P = (i: number, r: number): V3 => grid[r * (nu + 1) + i]!;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Vector3();
  if (layer === 'grund') {
    for (let r = 0; r < nv; r++) for (let i = 0; i < nu; i++) {
      c.set(pattern(i, r)).multiplyScalar(0.86);
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { pos.push(...P(i + x, r + y)); col.push(c.r, c.g, c.b); }
    }
    const b = tinted(pos, null, col);
    b.computeVertexNormals();
    g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, o);
    return;
  }
  // Ein Arm des V: Grat von unten zur Spitze, links und rechts fällt das Garn ab
  const ARM = [[0.5, -0.16, 1], [0.13, 1.04, 1], [0.03, 0.42, 0], [0.52, 0.5, 0]] as const, FACES = [[0, 1, 2], [0, 3, 1]] as const;
  for (let r = 0; r < nv; r++) for (let i = 0; i < nu; i++) {
    const p = P(i, r), q = P(i + 1, r), s = P(i, r + 1), t = P(i + 1, r + 1);
    A.set(q[0] - p[0] + t[0] - s[0], q[1] - p[1] + t[1] - s[1], q[2] - p[2] + t[2] - s[2]).multiplyScalar(0.5);
    B.set(s[0] - p[0] + t[0] - q[0], s[1] - p[1] + t[1] - q[1], s[2] - p[2] + t[2] - q[2]).multiplyScalar(0.5);
    N.crossVectors(A, B).normalize();
    const lift = o.lift ?? Math.min(A.length(), B.length()) * 0.24;
    const put = (x: number, y: number, h: number): void => {
      const a = (1 - x) * (1 - y), b = x * (1 - y), d = (1 - x) * y, e = x * y;
      pos.push(...[0, 1, 2].map((k) => p[k as 0] * a + q[k as 0] * b + s[k as 0] * d + t[k as 0] * e + N.getComponent(k) * h));
    };
    c.set(pattern(i, r)).multiplyScalar(0.96 + rnd(i, r) * 0.1);
    for (const side of [0, 1]) {
      const fx = (x: number) => (side ? 1 - x : x);
      for (const f of FACES) for (const n of side ? f.toReversed() : f) {
        const [x, y, ridge] = ARM[n]!, k = ridge ? 1.05 : 0.7;
        put(fx(x), y, ridge ? lift : 0.012);
        Q.copy(N);
        if (!ridge) Q.multiplyScalar(0.7).addScaledVector(A, ((n === 2) === !side ? -0.62 : 0.62) / A.length()).normalize();
        nor.push(Q.x, Q.y, Q.z);
        col.push(c.r * k, c.g * k, c.b * k);
      }
    }
  }
  g.add(tinted(pos, nor, col), 0, 0, 0, 1, 1, 1, 0xffffff, o);
}
/** Muster aus Zeilen, oberste zuerst. Zeichen stehen in `ink`, alles andere ist `ground`. */
export const motif = (rows: readonly string[], ink: Readonly<Record<string, number>>, ground: number): Pattern => (c, r) => {
  const s = rows[rows.length - 1 - r];
  return s === undefined ? ground : ink[s[((c % s.length) + s.length) % s.length]!] ?? ground;
};

/* --------------------------------------------------------- Drehkörper */
const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let q = cache.get(key);
  if (!q) {
    q = make();
    if (q.index) q = q.toNonIndexed();
    cache.set(key, q);
  }
  return q;
};
/** Drehkörper um y. Profil außen von unten nach oben; rundum glatt, im Profil kantig. */
export function turn(g: Geo, profile: readonly (readonly [r: number, y: number])[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number } = {}): void {
  const seg = o.seg ?? 18;
  g.add(once(`turn${seg}${JSON.stringify(profile)}`, () => {
    const pos: number[] = [], nor: number[] = [];
    for (let i = 1; i < profile.length; i++) {
      const [r0, y0] = profile[i - 1]!, [r1, y1] = profile[i]!, l = Math.hypot(r1 - r0, y1 - y0) || 1, a = (y1 - y0) / l, b = (r0 - r1) / l;
      for (let k = 0; k < seg; k++) {
        const v = (r: number, h: number, d: number): void => { const t = ((k + d) / seg) * TAU; pos.push(Math.sin(t) * r, h, Math.cos(t) * r); nor.push(Math.sin(t) * a, b, Math.cos(t) * a); };
        if (r0 > 0) { v(r0, y0, 0); v(r0, y0, 1); v(r1, y1, 1); }
        if (r1 > 0) { v(r0, y0, 0); v(r1, y1, 1); v(r1, y1, 0); }
      }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return q;
  }), x, y, z, 1, 1, 1, color, o);
}
/** Umriss mit Löchern, Dicke entlang z, Mitte bei z = 0 */
export type P2 = readonly [number, number];
const circle = (r: number, x = 0, y = 0, n = 24): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r] as const);
export function cut(g: Geo, key: string, ring: readonly P2[], t: number, x: number, y: number, z: number, color: number, o: Opt = {}, holes: readonly (readonly P2[])[] = []): void {
  g.add(once(`cut${key}/${t}`, () => {
    const s = new THREE.Shape(ring.map(([a, b]) => new THREE.Vector2(a, b)));
    for (const h of holes) s.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))));
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
  }), x, y, z, 1, 1, 1, color, o);
}

/* ---------------------------------------------------------------- Garn */
/** Faden durch die Punkte */
export function strand(g: Geo, pts: readonly V3[], r: number, color: number, o: Opt & { n?: number; seg?: number; closed?: boolean } = {}): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), o.closed ?? false, 'centripetal');
  g.add(new THREE.TubeGeometry(curve, o.n ?? pts.length * 3, r, o.seg ?? 5, o.closed ?? false).toNonIndexed(), 0, 0, 0, 1, 1, 1, color, o);
}
export const sag = (a: V3, b: V3, drop: number, n = 6): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
/** Reifen um y, dünn und billig */
export const band = (g: Geo, r: number, t: number, x: number, y: number, z: number, color: number, o?: Opt & { seg?: number }): void => turn(g, [[r, -t], [r + t, 0], [r, t], [r - t, 0], [r, -t]], x, y, z, color, o);
/** Garnknäuel, `turns` Wicklungen liegen obenauf */
export function ball(g: Geo, r: number, x: number, y: number, z: number, color: number, turns = 0, o: Opt = {}): void {
  g.ball(r, x, y, z, color, o, 9);
  const k = new THREE.Color(color);
  for (let i = 0; i < turns; i++) turn(g, [[r * 0.95, -r * 0.13], [r * 1.07, 0], [r * 0.95, r * 0.13]], x, y, z, k.set(color).multiplyScalar(0.8 + rnd(i, r) * 0.4).getHex(), { ...o, rx: i * 1.1 + rnd(i, 1), rz: rnd(i, 2) * 3.1, seg: 11 });
}
/** Bommel: unruhige Kugel, nah mit Wollflocken */
export function pompom(g: Geo, r: number, x: number, y: number, z: number, color: number, layer: 'grund' | 'maschen'): void {
  if (layer === 'grund') {
    g.add(once('bommel', () => {
      const s = new THREE.IcosahedronGeometry(1, 1), p = s.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const k = 0.94 + 0.1 * rnd(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50) + Math.round(p.getZ(i) * 50) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
      s.computeVertexNormals();
      return s;
    }), x, y, z, r, r, r, color, { snow: 0.25 });
    return;
  }
  const light = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.2).getHex(), n = 54;
  for (let i = 0; i < n; i++) {
    const h = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - h * h), a = i * 2.39996, d: V3 = [Math.cos(a) * q, h, Math.sin(a) * q], k = 0.84 + rnd(i, 6) * 0.1;
    g.add(once('flocke', () => { const o = new THREE.OctahedronGeometry(1, 0); o.setAttribute('normal', o.getAttribute('position').clone()); return o; }), x + d[0] * r * k, y + d[1] * r * k, z + d[2] * r * k, r * 0.24, r * 0.24, r * 0.32, i % 3 ? color : light, { ry: Math.atan2(d[0], d[2]), rx: -Math.asin(d[1]), snow: 0.25 });
  }
}
/** Stehende Garnrolle: Holzteller, darauf gewickeltes Garn. r ist der Teller. */
export function spool(g: Geo, r: number, h: number, x: number, y: number, z: number, yarn: number, o: Opt & { seg?: number; fine?: boolean } = {}): void {
  const e = h * 0.12, q = r * 0.86, seg = o.seg ?? 12;
  for (const k of [0, h - e]) turn(g, [[0, 0], [r, 0], [r, e], [0, e]], x, y + k, z, C.holzHell, { ...o, seg });
  if (!o.fine) { turn(g, [[q, e], [q, h - e]], x, y, z, yarn, { ...o, seg }); return; }
  const n = Math.max(4, Math.round((h - 2 * e) / (r * 0.26))), p: [number, number][] = [];
  for (let i = 0; i <= n * 2; i++) p.push([q * (i % 2 ? 1 : 0.93), e + ((h - 2 * e) * i) / (n * 2)]);
  turn(g, p, x, y, z, yarn, { ...o, seg });
}
/** Strang: gedrehte Garnschlaufe, hängt von (x, y, z) herab */
export function hank(g: Geo, x: number, y: number, z: number, color: number, l = 1.3, layer: 'grund' | 'maschen' = 'grund'): void {
  const w = l * 0.13, dark = new THREE.Color(color).multiplyScalar(0.8).getHex();
  if (layer === 'grund') {
    strand(g, [[x - w, y - l * 0.12, z], [x, y - 0.02, z], [x + w, y - l * 0.12, z], [x + w * 1.15, y - l * 0.55, z], [x + w * 0.7, y - l * 0.94, z], [x, y - l, z], [x - w * 0.7, y - l * 0.94, z], [x - w * 1.15, y - l * 0.55, z]], l * 0.085, color, { closed: true, n: 14, seg: 5, snow: 0.2 });
    return;
  }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) strand(g, Array.from({ length: 6 }, (_, i) => {
    const a = i * 1.5 + k * 3.14;
    return [x + s * w * 1.05 + Math.cos(a) * l * 0.075, y - l * (0.16 + i * 0.145), z + Math.sin(a) * l * 0.075] as const;
  }), l * 0.032, k ? dark : color, { n: 7, seg: 3, snow: 0.2 });
  g.box(l * 0.44, l * 0.06, l * 0.2, x, y - l * 0.3, z, C.creme, DRY);
}

/* --------------------------------------------------------------- Nähkasten */
/** Knopf mit vier Löchern, liegt in der Ebene xz, Unterkante y */
export function button(g: Geo, r: number, h: number, x: number, y: number, z: number, color: number, o: Opt & { thread?: number } = {}): void {
  const d = r * 0.24, n = r > 0.5 ? 24 : 12;
  g.at(x, y + h / 2, z, 0, () => {
    cut(g, `knopf${r}`, circle(r * 0.86, 0, 0, n), h * 0.7, 0, 0, 0, color, { ...o, rx: -Math.PI / 2 }, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => circle(r * 0.105, a! * d, b! * d, 7)));
    turn(g, [[r * 0.8, -h / 2], [r * 0.95, -h / 2], [r, 0], [r * 0.95, h / 2], [r * 0.8, h / 2], [r * 0.74, h * 0.34]], 0, 0, 0, color, { ...o, seg: n });
    if (o.thread !== undefined) for (const s of [-1, 1]) g.beam([-d, h * 0.42, s * d], [d, h * 0.42, -s * d], r * 0.055, o.thread, DRY);
  });
}
/** Knopf als Zierde an einer Wand, Schauseite +z vor `ry` */
export function stud(g: Geo, r: number, x: number, y: number, z: number, color: number, ry = 0): void {
  g.cyl(r, r, 0.05, x, y - 0.025, z, color, { rx: Math.PI / 2, ry, snow: 0 }, 9);
  g.at(x, y, z, ry, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.add(once('loch', () => new THREE.PlaneGeometry(1, 1)), a * r * 0.3, b * r * 0.3, 0.034, r * 0.24, r * 0.24, 1, C.dunkel, DRY); });
}
/** Stricknadel von a nach b, Knauf bei b */
export function needle(g: Geo, a: V3, b: V3, r: number, color: number, knob: number = C.ziegel, o?: Opt): void {
  g.beam(a, b, r, color, o);
  if (knob >= 0) g.ball(r * 2.5, b[0], b[1], b[2], knob, { snow: 0.4 }, 10);
}
/** Papierschild am Faden, hängt von (x, y, z) */
export function tag(g: Geo, x: number, y: number, z: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    strand(g, [[0, 0, 0], [0.05, -0.12, 0.03], [0, -0.24, 0.03]], 0.014, WARE.band, { ...DRY, n: 5, seg: 4 });
    g.box(0.36, 0.24, 0.014, 0, -0.47, 0.03, C.creme, DRY);
  });
}
export const wood = (i: number): number => [0xb9793e, 0xad6f38, 0xc4854a, 0xb37540][Math.floor(rnd(i, 9) * 4)]!;
