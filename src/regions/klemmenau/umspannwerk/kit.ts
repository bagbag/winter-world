import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { WARE, type Model, type V3, type WindowSpot } from '../../model.ts';

/** Baukasten Klemmenau: Bauteile, Farben, Bildzeichen der Stromviertel. */

export const TAU = Math.PI * 2;
/** Messing steht nur an Griffen und nur auf Eisen (docs/bedienung.md, „Griffe“). Kupfer ist deutlich röter. */
export const C = {
  kupfer: 0xb5613a, kupferHell: 0xcf8358, kupferDunkel: 0x84422a, messing: 0xd9a441, eisen: 0x1b1d1e,
  zinn: 0xb4bcc2, zinnDunkel: 0x7d868d, alu: 0xcfd5da, chip: 0x2b2e33, chipHell: 0x3d4148, ferrit: 0x3b3d44,
  platine: 0x2c6a4b, creme: 0xf0e6cc, skala: 0xf7efd8, tinte: 0x2a2320, keramik: 0xece5d6,
  bernstein: 0xffb040, warm: 0xffbf73, rot: 0xd23a2c, papier: 0xf5ecd8,
} as const;
/** Kein Schnee auf diesem Teil */
export const DRY: Opt = { snow: 0 };
/** Brennt auch bei Tag und ohne Netz: nur für Anzeigen, die selbst sagen, ob Strom da ist */
export const still = (k: number): Opt => ({ snow: 0, glow: -k });
/** Lampe am Netz: nachts, solange das Viertel Strom hat */
export const lit = (k: number): Opt => ({ snow: 0, glow: k });

export const bare = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const satisfies Partial<Model>;
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });
/** Punkt auf einem Kreis; Winkel 0 zeigt nach +z */
export const polar = (r: number, a: number): readonly [x: number, z: number] => [Math.sin(a) * r, Math.cos(a) * r];

/* ------------------------------------------------------------- Körper */
export type P2 = readonly [number, number];
const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    const q = make();
    cache.set(key, (g = q.index ? q.toNonIndexed() : q));
  }
  return g;
};
/** Drehkörper aus (Radius, Höhe), außen von unten nach oben. Kanten über 40 Grad bleiben scharf. `from`/`arc` schneidet ein Stück heraus. */
export function turn(g: Geo, p: readonly P2[], seg: number, x: number, y: number, z: number, color: number, o: Opt & { from?: number; arc?: number } = {}): void {
  const from = o.from ?? 0, arc = o.arc ?? TAU;
  g.add(once(`turn${seg}/${from}/${arc}/${p.join()}`, () => {
    const flat = p.slice(1).map((b, i) => {
      const dr = b[0] - p[i]![0], dy = b[1] - p[i]![1], l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l] as const;
    });
    const nor = (i: number, e: 0 | 1): P2 => {
      const a = flat[i]!, b = flat[i + (e ? 1 : -1)];
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.766) return a;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    const pos: number[] = [], ns: number[] = [];
    for (let i = 0; i < flat.length; i++) for (let k = 0; k < seg; k++) {
      const v = (e: 0 | 1, d: 0 | 1) => {
        const a = from + ((k + d) / seg) * arc, [r, h] = p[i + e]!, n = nor(i, e);
        pos.push(Math.sin(a) * r, h, Math.cos(a) * r);
        ns.push(Math.sin(a) * n[0], n[1], Math.cos(a) * n[0]);
      };
      if (p[i]![0] > 0) { v(0, 0); v(0, 1); v(1, 1); }
      if (p[i + 1]![0] > 0) { v(0, 0); v(1, 1); v(1, 0); }
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3));
    return b;
  }), x, y, z, 1, 1, 1, color, o);
}
/** Platte mit Umriss in der xy-Ebene, Dicke nach +z */
export function slab(g: Geo, key: string, p: readonly P2[], depth: number, x: number, y: number, z: number, color: number, o?: Opt, holes: readonly (readonly P2[])[] = []): void {
  g.add(once('slab' + key, () => {
    const s = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b)));
    s.holes.push(...holes.map((h) => new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))));
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  }), x, y, z, 1, 1, 1, color, o);
}
/** Runder Aufdruck, Schauseite +z */
export const disc = (g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt, seg = 16): void => void g.add(once('disc' + seg, () => new THREE.CircleGeometry(1, seg)), x, y, z, r, r, 1, color, { snow: 0, ...o });
/** Flacher Aufdruck, Mitte im Ursprung, Schauseite +z */
export const patch = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(once('patch', () => new THREE.PlaneGeometry(1, 1)), x, y, z, w, h, 1, color, { snow: 0, ...o });
/** Gebogener Draht durch alle Punkte */
export function wire(g: Geo, p: readonly V3[], r: number, color: number, n: number, sides = 6, o: Opt = DRY): void {
  const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), false, 'centripetal'), n, r, sides).toNonIndexed();
  g.add(t, 0, 0, 0, 1, 1, 1, color, o);
  t.dispose();
}
/** Lötstelle: Kupferauge und Zinnkegel, darin steckt ein Beinchen. */
export function solder(g: Geo, x: number, z: number, r: number, seg = 14): void {
  turn(g, [[r * 1.7, -0.2], [r * 1.7, 0.07], [r, 0.07]], seg, x, 0, z, C.kupfer, { snow: 0.25 });
  turn(g, [[r * 1.15, 0.05], [r * 0.7, 0.16], [r * 0.42, 0.42], [0, 0.5]], seg, x, 0, z, C.zinn, { snow: 0.2 });
}
/** Nachgezogene Perle: Isolator aus grünem Glas */
export function bead(g: Geo, x: number, y: number, z: number, r: number, seg = 8): void {
  turn(g, [[0, -r], [r * 0.95, -r * 0.45], [r * 0.6, 0], [r * 0.8, r * 0.45], [0, r]], seg, x, y, z, 0x57b57c, DRY);
}

/* ------------------------------------------------------- Bildzeichen */
/** Viertel in der Reihenfolge von QUARTERS: Haus, Gleis, Stern, Fisch, Berg, Päckchen */
export const VIERTEL = 6;
const star: P2[] = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 0.2 : 0.5; return [Math.sin(a) * r, Math.cos(a) * r]; });
const signs: readonly (readonly (readonly P2[])[])[] = [
  [[[-0.32, -0.45], [0.32, -0.45], [0.32, 0.05], [0.5, 0.05], [0, 0.5], [-0.5, 0.05], [-0.32, 0.05]]],
  [[[-0.3, -0.5], [-0.18, -0.5], [-0.18, 0.5], [-0.3, 0.5]], [[0.18, -0.5], [0.3, -0.5], [0.3, 0.5], [0.18, 0.5]], ...[-0.36, 0, 0.36].map((y): P2[] => [[-0.48, y - 0.07], [0.48, y - 0.07], [0.48, y + 0.07], [-0.48, y + 0.07]])],
  [star],
  [[[-0.5, -0.26], [-0.22, 0], [0.05, -0.24], [0.32, -0.2], [0.5, 0], [0.32, 0.2], [0.05, 0.24], [-0.22, 0.03], [-0.5, 0.26]]],
  [[[-0.5, -0.4], [0.5, -0.4], [0.24, 0.1], [0.12, 0], [-0.1, 0.45]]],
  [[[-0.42, -0.45], [-0.06, -0.45], [-0.06, 0.18], [-0.42, 0.18]], [[0.06, -0.45], [0.42, -0.45], [0.42, 0.18], [0.06, 0.18]], [[-0.3, 0.26], [0, 0.26], [-0.1, 0.48]], [[0, 0.26], [0.3, 0.26], [0.1, 0.48]]],
];
/** Bildzeichen eines Viertels, 1 × `size`, Schauseite +z */
export function zeichen(g: Geo, q: number, x: number, y: number, z: number, size: number, color: number, o?: Opt): void {
  signs[q]!.forEach((p, i) => g.add(once(`zeichen${q}/${i}`, () => new THREE.ShapeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))))), x, y, z, size, size, 1, color, { snow: 0, ...o }));
}
/** Pfotenabdruck, 1 × `size`, Schauseite +z */
export function paw(g: Geo, x: number, y: number, z: number, size: number, color: number, o?: Opt): void {
  const put = (dx: number, dy: number, r: number, sy = 1) => {
    const lie = o?.rx ?? 0, c = Math.cos(lie), s = Math.sin(lie);
    disc(g, r * size, x + dx * size, y + dy * size * c, z + dy * size * s, color, { ...o, sy }, 12);
  };
  put(0, -0.16, 0.25, 0.85);
  for (const [dx, dy] of [[-0.36, 0.1], [-0.13, 0.3], [0.13, 0.3], [0.36, 0.1]] as const) put(dx, dy, 0.11, 1.25);
}
/** Endchen vom roten Faden mit Papierschild */
export function threadEnd(g: Geo, x: number, y: number, z: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    wire(g, [[0, 0, 0], [0.1, -0.13, 0.05], [0.04, -0.28, 0.1], [0.12, -0.42, 0.09]], 0.018, WARE.band, 7, 5);
    g.box(0.24, 0.3, 0.012, 0.12, -0.72, 0.09, C.papier, { snow: 0, rz: 0.12 });
    g.box(0.15, 0.03, 0.02, 0.12, -0.56, 0.09, 0x35506b, { snow: 0, rz: 0.12 });
  });
}
