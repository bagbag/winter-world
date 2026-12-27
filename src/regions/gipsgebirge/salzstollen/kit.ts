import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { noise2 } from '../../../core/math.ts';
import { WARE, type LampSpot, type V3, type WindowSpot } from '../../model.ts';

/** Bausteine des Salzstollens: Drehkörper, gebogene Flächen, Draht, Kristalle und der hohle Gipsbuckel. */
export { WARE } from '../../model.ts';
export type { Model, Part, Pose, V3 } from '../../model.ts';

export const C = {
  gips: 0xe4ded2, gipsBruch: 0xf6f1e6, gipsSchatten: 0xb9b2a6, chrom: 0xb4bec6, chromDunkel: 0x6d7880, eisen: 0x343b42, messing: 0xd6a344,
  petrol: 0x2c6670, petrolDunkel: 0x1f474f, creme: 0xf0e4cb, holz: 0xc99a5e, holzDunkel: 0x7d5433, holzTief: 0x4c3324,
  salz: WARE.salz, salzHell: 0xf9ccd4, salzTief: 0xcf6f88, glas: 0xc4dade, zeitung: 0xcdc6b6, druck: 0x55524e, dunkel: 0x1a1518, warm: 0xffbe78, faden: WARE.band,
} as const;
/** Kein Schnee auf diesem Teil */
export const DRY: Opt = { snow: 0 };
export const LIT = 0xffd9a0;

export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });
export const lamp = (x: number, y: number, z: number, r: number, power = 0.7, color: number = C.warm): LampSpot => ({ x, y, z, r, power, color });

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    cache.set(key, g);
  }
  return g;
};
const mesh = (pos: number[], nor: number[] | null, col?: number[]): THREE.BufferGeometry => {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (nor) b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else b.computeVertexNormals();
  return b;
};

/** Drehkörper um y. Profil von unten nach oben zeigt nach außen, von oben nach unten nach innen. `soft` rundet, `flat` zeigt Facetten. */
export function turn(g: Geo, profile: readonly (readonly [r: number, y: number])[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number; soft?: boolean; flat?: boolean } = {}): void {
  const seg = o.seg ?? 20, soft = o.soft ?? false, flat = o.flat ?? false;
  g.add(once(`turn${seg}${soft}${flat}${JSON.stringify(profile)}`, () => {
    const pos: number[] = [], nor: number[] = [], n = profile.length - 1;
    const face = Array.from({ length: n }, (_, i) => {
      const dr = profile[i + 1]![0] - profile[i]![0], dy = profile[i + 1]![1] - profile[i]![1], l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l] as const;
    });
    const normal = (i: number, e: 0 | 1) => {
      if (!soft) return face[i]!;
      const a = face[Math.max(0, i + e - 1)]!, b = face[Math.min(n - 1, i + e)]!, l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] as const;
    };
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
      const v = (e: 0 | 1, d: 0 | 1) => {
        const a = ((k + d) / seg) * Math.PI * 2, b = flat ? ((k + 0.5) / seg) * Math.PI * 2 : a, [r, h] = profile[i + e]!, m = normal(i, e);
        pos.push(Math.sin(a) * r, h, Math.cos(a) * r);
        nor.push(Math.sin(b) * m[0], m[1], Math.cos(b) * m[0]);
      };
      if (profile[i]![0] > 0) { v(0, 0); v(0, 1); v(1, 1); }
      if (profile[i + 1]![0] > 0) { v(0, 0); v(1, 1); v(1, 0); }
    }
    return mesh(pos, nor);
  }), x, y, z, 1, 1, 1, color, o);
}

/** Fläche über (u, v) in 0…1, Schauseite u × v. `flat` gibt jeder Facette eigene Kante und Tönung. Nicht zwischengespeichert: jede Fläche ist ein Einzelstück. */
export function sheet(g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, color: number, o: Opt & { flip?: boolean; flat?: boolean; tint?: (u: number, v: number, p: V3) => number } = {}): void {
  const P: V3[] = [], pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv));
  const row = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * row + i, q = (i + j) % 2 && o.flat ? [a, a + 1, a + row, a + 1, a + row + 1, a + row] : [a, a + 1, a + row + 1, a, a + row + 1, a + row];
    idx.push(...(o.flip ? q.reverse() : q));
  }
  let b: THREE.BufferGeometry;
  if (o.flat) {
    idx.forEach((i, k) => {
      const t = idx[k - (k % 3)]!, c = o.tint?.((t % row) / nu, Math.floor(t / row) / nv + (k % 6 < 3 ? 0 : 0.01), P[t]!) ?? 1;
      pos.push(...P[i]!);
      col.push(c, c, c);
    });
    b = mesh(pos, null, col);
  } else {
    P.forEach((p, i) => {
      const c = o.tint?.((i % row) / nu, Math.floor(i / row) / nv, p) ?? 1;
      pos.push(...p);
      col.push(c, c, c);
    });
    const s = mesh(pos, null, col);
    s.setIndex(idx);
    s.computeVertexNormals();
    b = s.toNonIndexed();
  }
  g.add(b, 0, 0, 0, 1, 1, 1, color, o);
  b.dispose();
}

export type P2 = readonly [number, number];
/** Platte mit beliebigem Umriss in der xy-Ebene, Dicke mittig um z = 0 */
export function slab(g: Geo, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o: Opt & { holes?: readonly (readonly P2[])[] } = {}): void {
  const path = (q: readonly P2[]) => q.map(([a, b]) => new THREE.Vector2(a, b)), s = new THREE.Shape(path(p));
  s.holes.push(...(o.holes ?? []).map((h) => new THREE.Path(path(h))));
  const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth / 2);
  g.add(e.index ? e.toNonIndexed() : e, x, y, z, 1, 1, 1, color, o);
  e.dispose();
}
/** Aufdruck: flaches Rechteck, Schauseite +z */
export const patch = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(once('patch', () => new THREE.PlaneGeometry(1, 1)), x, y, z, w, h, 1, color, { snow: 0, ...o });
export const dot = (g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt, n = 12): void => void g.add(once('dot' + n, () => new THREE.CircleGeometry(1, n)), x, y, z, r, r, 1, color, { snow: 0, ...o });
/** Dünner Draht mit vier Seiten, ohne Deckel */
export function wire(g: Geo, a: V3, b: V3, r: number, color: number, o: Opt = {}): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  g.add(once('wire', () => new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).rotateX(Math.PI / 2)), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, l, color, { snow: 0, ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
export const line = (g: Geo, pts: readonly V3[], r: number, color: number, o?: Opt): void => { for (let i = 1; i < pts.length; i++) wire(g, pts[i - 1]!, pts[i]!, r, color, o); };
/** Ring um y */
export const hoop = (g: Geo, r: number, t: number, x: number, y: number, z: number, color: number, o: Opt & { seg?: number } = {}): void => turn(g, [[r, -t], [r + t, 0], [r, t], [r - t, 0], [r, -t]], x, y, z, color, { soft: true, ...o });
/** Salzkristall: sechseckige Säule mit Spitze. Glimmt immer ein wenig. */
export function crystal(g: Geo, r: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  turn(g, [[1, 0], [0.86, 0.68], [0, 1]], x, y, z, color, { seg: 6, flat: true, snow: 0, glow: -0.22, sx: r, sy: h, sz: r, ...o });
}
/** Vierteiliges Brett: Eisstiel mit runden Enden, Länge entlang x */
export function stick(g: Geo, l: number, h: number, t: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once(`stick${l.toFixed(2)}/${h}/${t}`, () => {
    const s = new THREE.Shape(), r = h / 2;
    s.absarc(l / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(-l / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -t / 2);
  }), x, y, z, 1, 1, 1, color, o);
}
export const ring = (n: number, r: number, from = 0): [x: number, z: number, a: number][] => Array.from({ length: n }, (_, i) => {
  const a = from + (i / n) * Math.PI * 2;
  return [Math.sin(a) * r, Math.cos(a) * r, a];
});
/** Fester Streuwert 0…1 zu einer Nummer */
export const jit = (i: number, k = 0): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Der rote Faden mit Papierschild. Das Wort zeigt später die Oberfläche. */
export function threadTag(g: Geo, x: number, y: number, z: number, l: number): void {
  line(g, [[x, y, z], [x + 0.07, y - l * 0.35, z + 0.05], [x - 0.03, y - l * 0.7, z + 0.08], [x + 0.03, y - l, z + 0.08]], 0.022, C.faden);
  g.box(0.36, 0.5, 0.015, x + 0.04, y - l - 0.5, z + 0.08, C.creme, { snow: 0, rz: 0.1 });
  for (const s of [-1, 1]) g.add(once('dot8', () => new THREE.CircleGeometry(1, 8)), x + 0.03, y - l - 0.09, z + 0.08 + s * 0.01, 0.035, 0.035, 1, C.faden, { snow: 0, ry: s > 0 ? 0 : Math.PI });
}

/* ------------------------------------------------------------- Gipsbuckel */
const POW = 2.6;
/** Buckel mit Loch in der Vorderseite. W halbe Breite, H Höhe, D Tiefe bis zum Grat, B Tiefe dahinter. */
export type Hump = { readonly w: number; readonly h: number; readonly d: number; readonly b: number; readonly seed: number };
/** Vorderfläche ohne Unebenheit: z = 0 am Fuß der Mitte, −d am Grat */
export const face = (m: Hump, x: number, y: number, inset = 0): number => m.d * (Math.max(0, 1 - Math.abs(x / m.w) ** POW - Math.abs(y / m.h) ** POW) ** (1 / POW) - 1) - inset;
/** Bogen als Lochrand: halbe Breite, Höhe, Winkel 0 rechts … π links */
export const arch = (hw: number, h: number, a: number): P2 => [hw * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62, h * Math.max(0, Math.sin(a)) ** 0.62];
/**
 * Zeichnet die Haut: vom Lochrand über den Grat bis zum hinteren Fuß. `hole(u)` läuft gegen den Uhrzeigersinn,
 * `centre` ist die Mitte des Lochs. Der Fuß reicht 0,8 unter y = 0, damit das Gelände anschließen kann.
 */
export function hump(g: Geo, m: Hump, hole: (u: number) => P2, centre: P2, nu: number, nv: number): void {
  const out = (u: number): P2 => {
    const [hx, hy] = hole(u), dx = hx - centre[0], dy = hy - centre[1], l = Math.hypot(dx, dy) || 1;
    let a = 0, b = 60;
    for (let i = 0; i < 24; i++) {
      const t = (a + b) / 2, x = centre[0] + (dx / l) * t, y = centre[1] + (dy / l) * t;
      if (y < 0 || Math.abs(x / m.w) ** POW + (y / m.h) ** POW > 1) b = t; else a = t;
    }
    return [centre[0] + (dx / l) * a, centre[1] + (dy / l) * a];
  };
  const rough = (p: V3, k: number): V3 => {
    const [x, y, z] = p, n = noise2(x * 0.34 + m.seed, y * 0.4 + z * 0.3) + 0.45 * noise2(x * 0.9 - m.seed, y * 0.8 - z * 0.7) - 0.72;
    const low = Math.max(0, 1 - y / 0.9), q = n * 1.7 * k, side = Math.max(-1, Math.min(1, (z + m.d) / 2));
    return [x * (1 + (q * 0.6) / m.w) + (Math.abs(x) > m.w * 0.6 ? Math.sign(x) * q * 0.5 : 0), Math.max(0, y + q * (y / m.h) * 1.1) - 0.8 * low, z + side * (q * 0.75 + low * 0.25)];
  };
  const tone = (p: V3): number => 0.86 + 0.2 * noise2(p[0] * 0.8 + p[1] * 1.7, p[2] * 0.8 + 5) - 0.1 * Math.max(0, 1 - p[1] / 1.6);
  const o = { snow: 0.75, flip: true, tint: (_u: number, _v: number, p: V3) => tone(p) };
  sheet(g, nu, nv, (u, v) => {
    const h = hole(u), e = out(u), s = v ** 1.25, w = Math.sin((s * Math.PI) / 2), x = h[0] + (e[0] - h[0]) * w, y = h[1] + (e[1] - h[1]) * w;
    return rough([x, y, v === 1 ? -m.d : face(m, x, y)], Math.min(1, v * 2.4));
  }, C.gips, o);
  // Rückseite vom Grat an, mit denselben Randpunkten, damit keine Naht klafft
  sheet(g, nu, Math.round(nv * 0.6), (u, v) => {
    const [x, y] = out(u), k = Math.max(0, 1 - v ** POW) ** (1 / POW), far = v * m.b;
    return rough([x * k, y * k, -m.d - far], 1);
  }, C.gips, o);
}
