import * as THREE from 'three';
import type { Geo, Opt } from '../../view/geo.ts';
import type { Lamp } from '../../view/lightmap.ts';
import type { SignOpts } from '../../view/material.ts';
import type { Win } from '../../view/windows.ts';

/*
 * Bausteine des Harzmeers. Jedes Modell steht im eigenen Ursprung, Fuß bei y = 0, Schauseite nach +z.
 * `base` ist die Grundform und steht für sich, `detail` kommt aus der Nähe dazu und ersetzt nichts.
 * Lampen, Fenster, Rauch und Schilder sind Daten; `placed` rechnet sie in die Lage des Modells um.
 */
export type V3 = readonly [x: number, y: number, z: number];
export type Draw = (g: Geo) => void;
export type Shape = { readonly base: Draw; readonly detail: Draw };
export type LampSpot = Omit<Lamp, 'q'> & { readonly y: number };
export type WindowSpot = Omit<Win, 'house' | 'q' | 'seed'>;
export type SignSpot = { readonly text: string; readonly w: number; readonly h: number; readonly o?: SignOpts; readonly m: THREE.Matrix4 };
export type Spots = { readonly lamps: readonly LampSpot[]; readonly windows: readonly WindowSpot[]; readonly smokes: readonly V3[]; readonly signs: readonly SignSpot[] };
/** Bewegtes Teil. `at` ist der Drehpunkt, gerechnet vom Elternteil oder vom Modell; gezeichnet wird um ihn herum. */
export type Part = Shape & { readonly name: string; readonly parent?: string; readonly at: V3; readonly motion: string };
export type Model = Shape & Spots & { readonly parts: readonly Part[] };
export type Placed = { readonly name: string; readonly model: Model; readonly at: V3; readonly ry: number };

export const nothing: Draw = () => {};
export const model = (m: Partial<Model> & { base: Draw }): Model => ({ detail: nothing, parts: [], lamps: [], windows: [], smokes: [], signs: [], ...m });

const pose = (x: number, y: number, z: number, ry: number, rx = 0): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
export const WARM = 0xffb066;
export const lampAt = (x: number, y: number, z: number, r: number, power = 0.7, color = WARM): LampSpot => ({ x, y, z, r, power, color: new THREE.Color(color) });
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: pose(x, y, z, ry), w, h, kind });
export const signAt = (text: string, x: number, y: number, z: number, ry: number, w: number, h: number, o?: SignOpts, rx = 0): SignSpot => ({ text, w, h, ...(o ? { o } : {}), m: pose(x, y, z, ry, rx) });

/** Daten eines Modells an seinem Platz in der Welt */
export function placed(s: Spots, at: V3, ry: number): Spots {
  const t = pose(at[0], at[1], at[2], ry);
  const move = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(t);
  return {
    lamps: s.lamps.map((l) => { const p = move(l.x, l.y, l.z); return { ...l, x: p.x, y: p.y, z: p.z }; }),
    windows: s.windows.map((w) => ({ ...w, m: t.clone().multiply(w.m) })),
    smokes: s.smokes.map((q) => { const p = move(...q); return [p.x, p.y, p.z] as const; }),
    signs: s.signs.map((q) => ({ ...q, m: t.clone().multiply(q.m) })),
  };
}

/** Eine Ware behält ihre Farbe über den ganzen Tisch. */
export const HUE = {
  wood: 0xe0ac4c, woodDark: 0xa9743a, band: 0xb8322c, paper: 0x3f74b5, flour: 0xf2ece0, glass: 0x4fa382, salt: 0xe79aa6,
  rule: 0xf0c437, ink: 0x2a2320, brass: 0xd8a94a, iron: 0x33454a, steel: 0xa9b4bb, cream: 0xf0e3c6, sand: 0xe6cf9c, rope: 0xcdb084, card: 0xb98a56, cork: 0xc99a68,
} as const;

/* ------------------------------------------------------------- Körper */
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
/** Drehkörper. Profil außen von unten nach oben, innen von oben nach unten. `soft` rundet die Kanten, `tint` tönt je Ring. */
export function turn(g: Geo, profile: readonly (readonly [r: number, y: number])[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number; soft?: boolean; tint?: (i: number) => number } = {}): void {
  const seg = o.seg ?? 24, soft = o.soft ?? false, tint = o.tint;
  const geo = once(`turn${seg}${soft}${JSON.stringify(profile)}${tint ? profile.map((_, i) => tint(i)).join() : ''}`, () => {
    const n = profile.length - 1, pos: number[] = [], nor: number[] = [], col: number[] = [];
    const flat = Array.from({ length: n }, (_, i) => {
      const dr = profile[i + 1]![0] - profile[i]![0], dy = profile[i + 1]![1] - profile[i]![1], l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l] as const;
    });
    const at = (i: number, end: 0 | 1) => {
      if (!soft) return flat[i]!;
      const a = flat[Math.max(0, i + end - 1)]!, b = flat[Math.min(n - 1, i + end)]!, l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] as const;
    };
    for (let i = 0; i < n; i++)
      for (let k = 0; k < seg; k++) {
        const v = (e: 0 | 1, d: 0 | 1) => {
          const a = ((k + d) / seg) * Math.PI * 2, [r, h] = profile[i + e]!, m = at(i, e), c = tint?.(i) ?? 1;
          pos.push(Math.sin(a) * r, h, Math.cos(a) * r);
          nor.push(Math.sin(a) * m[0], m[1], Math.cos(a) * m[0]);
          col.push(c, c, c);
        };
        if (profile[i]![0] > 0) { v(0, 0); v(0, 1); v(1, 1); }
        if (profile[i + 1]![0] > 0) { v(0, 0); v(1, 1); v(1, 0); }
      }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return b;
  });
  g.add(geo, x, y, z, 1, 1, 1, color, o);
}
/** Gebogene Fläche über (u, v) in 0…1. Schauseite ist u × v; `both` zeichnet auch die Rückseite. */
export function sheet(g: Geo, key: string, nu: number, nv: number, at: (u: number, v: number) => V3, color: number, o: Opt & { flip?: boolean; both?: boolean; tint?: (u: number, v: number) => number } = {}): void {
  const geo = once(`sheet:${key}:${nu}:${nv}:${o.flip ?? false}:${o.both ?? false}`, () => {
    const b = new THREE.BufferGeometry(), pos: number[] = [], col: number[] = [], idx: number[] = [], row = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      pos.push(...at(i / nu, j / nv));
      const c = o.tint?.(i / nu, j / nv) ?? 1;
      col.push(c, c, c);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * row + i, q = [a, a + 1, a + row + 1, a, a + row + 1, a + row];
      idx.push(...(o.flip ? q.reverse() : q));
    }
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    b.setIndex(idx);
    b.computeVertexNormals();
    if (!o.both) return b;
    const f = b.toNonIndexed(), n = f.getAttribute('position').count, out = new THREE.BufferGeometry();
    for (const [name, sign] of [['position', 1], ['normal', -1], ['color', 1]] as const) {
      const a = f.getAttribute(name).array, r = new Float32Array(n * 6);
      r.set(a);
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) r[(n + i) * 3 + c] = sign * a[(n - 1 - i) * 3 + c]!;
      out.setAttribute(name, new THREE.BufferAttribute(r, 3));
    }
    return out;
  });
  g.add(geo, 0, 0, 0, 1, 1, 1, color, o);
}
/** Kantige Säule mit flachen Seiten (Mutter, Bleistift) */
export function prism(g: Geo, n: number, rt: number, rb: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  const k = rb ? rt / rb : 1;
  g.add(once(`prism${n}/${rb ? k.toFixed(3) : 'spitz'}`, () => { const f = new THREE.CylinderGeometry(k, rb ? 1 : 0, 1, n).toNonIndexed(); f.computeVertexNormals(); return f; }), x, y + h / 2, z, rb || rt, h, rb || rt, color, o);
}
/** Brett mit runden Enden, Länge entlang x, Mitte im Ursprung */
export function slat(g: Geo, l: number, h: number, t: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once(`slat${l}/${h}/${t}`, () => {
    const s = new THREE.Shape(), r = h / 2;
    s.absarc(l / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(-l / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -t / 2);
  }), x, y, z, 1, 1, 1, color, o);
}
/** Aufdruck: flaches Rechteck, Mitte im Ursprung, Schauseite +z (vor `ry`, `rx`) */
export function patch(g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once('patch', () => new THREE.PlaneGeometry(1, 1)), x, y, z, w, h, 1, color, { snow: 0, ...o });
}
/** Runder Aufdruck */
export function dot(g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(once('dot', () => new THREE.CircleGeometry(1, 10)), x, y, z, r, r, 1, color, { snow: 0, ...o });
}
/** Linie aus Balken */
export function line(g: Geo, pts: readonly V3[], r: number, color: number, o?: Opt): void {
  for (let i = 1; i < pts.length; i++) g.beam(pts[i - 1]!, pts[i]!, r, color, o);
}
/** Durchhängende Leine */
export const sag = (a: V3, b: V3, drop: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
/** Liegender Ring, glatter als `Geo.torus` */
export function hoop(g: Geo, r: number, t: number, x: number, y: number, z: number, color: number, o: Opt & { seg?: number } = {}): void {
  turn(g, [[r, -t], [r + t, 0], [r, t], [r - t, 0], [r, -t]], x, y, z, color, { seg: 28, soft: true, ...o });
}

/* ------------------------------------------------------------ Ziffern */
/** Strichzüge auf einem Feld 1 × 1,6 */
const DIGITS: readonly (readonly (readonly [number, number])[])[] = [
  [[0.5, 1.6], [0.12, 1.3], [0.06, 0.8], [0.12, 0.3], [0.5, 0], [0.88, 0.3], [0.94, 0.8], [0.88, 1.3], [0.5, 1.6]],
  [[0.2, 1.25], [0.6, 1.6], [0.6, 0]],
  [[0.08, 1.2], [0.25, 1.52], [0.7, 1.55], [0.9, 1.2], [0.75, 0.8], [0.08, 0], [0.95, 0]],
  [[0.1, 1.45], [0.6, 1.6], [0.88, 1.25], [0.5, 0.88], [0.92, 0.5], [0.65, 0.05], [0.08, 0.15]],
  [[0.7, 0], [0.7, 1.6], [0.05, 0.45], [0.98, 0.45]],
  [[0.88, 1.6], [0.2, 1.6], [0.14, 0.9], [0.65, 0.98], [0.93, 0.55], [0.6, 0.03], [0.08, 0.12]],
  [[0.8, 1.55], [0.3, 1.2], [0.08, 0.5], [0.45, 0], [0.9, 0.3], [0.8, 0.8], [0.3, 0.85], [0.1, 0.55]],
  [[0.06, 1.6], [0.94, 1.6], [0.35, 0]],
  [[0.5, 0.86], [0.14, 1.2], [0.5, 1.6], [0.86, 1.2], [0.5, 0.86], [0.08, 0.42], [0.5, 0], [0.92, 0.42], [0.5, 0.86]],
  [[0.2, 0.05], [0.7, 0.4], [0.92, 1.1], [0.55, 1.6], [0.1, 1.3], [0.2, 0.8], [0.7, 0.75], [0.9, 1.05]],
];
/** Gedruckte Zahl, mittig auf (x, y, z). Man liest sie von +z, von −z oder liegend von oben. */
export function digits(g: Geo, n: number, x: number, y: number, z: number, size: number, color: number, face: 1 | -1 | 'liegend' = 1): void {
  const s = String(n), k = size / 1.6, step = 1.32;
  [...s].forEach((c, i) => {
    const line = DIGITS[+c]!, ox = (i - (s.length - 1) / 2) * step - 0.5;
    for (let j = 1; j < line.length; j++) {
      const [ax, ay] = line[j - 1]!, [bx, by] = line[j]!, w = (Math.hypot(bx - ax, by - ay) + 0.14) * k, h = 0.2 * k;
      const px = (ox + (ax + bx) / 2) * k, py = ((ay + by) / 2 - 0.8) * k, rz = Math.atan2(by - ay, bx - ax);
      if (face === 'liegend') patch(g, w, h, x + px, y, z - py, color, { rx: -Math.PI / 2, rz });
      else patch(g, w, h, x + face * px, y + py, z, color, { ry: face > 0 ? 0 : Math.PI, rz });
    }
  });
}

/* --------------------------------------------------------- Wiederkehrendes */
/** Streichholz als Balken, roter Kopf am Ende b */
export function match(g: Geo, a: V3, b: V3, r: number, color: number = HUE.wood, head = true): void {
  g.beam(a, b, r, color);
  if (head) g.ball(r * 1.65, b[0], b[1], b[2], HUE.band, { sy: 1.25, snow: 0 }, 7);
}
/** Stecknadel als Pfosten */
export function pin(g: Geo, x: number, y: number, z: number, h: number, color: number, r = 0.035): void {
  g.cyl(r, r, h, x, y, z, HUE.steel, { snow: 0 }, 6);
  g.ball(r * 3.4, x, y + h, z, color, { snow: 0.4 }, 8);
}
export const ring = (n: number, r: number, from = 0): [x: number, z: number, a: number][] => Array.from({ length: n }, (_, i) => {
  const a = from + (i / n) * Math.PI * 2;
  return [Math.sin(a) * r, Math.cos(a) * r, a];
});
/** Zeichnet ein Kleinteil an mehrere Plätze: [x, y, z, ry?, Größe?] */
export type Seat = readonly [x: number, y: number, z: number, ry?: number, scale?: number];
export const seat = (g: Geo, draw: Draw, seats: readonly Seat[]): void => {
  for (const [x, y, z, ry = 0, k = 1] of seats) g.at(x, y, z, ry, () => draw(g), k);
};
