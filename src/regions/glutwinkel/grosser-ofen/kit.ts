import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { Model, V3, WindowSpot } from '../../model.ts';

/** Werkzeug und Farben des Großen Ofens: Drehkörper, Flächen, Rohre, Strichschrift. */

/**
 * Bauwerk mit Feuer. Teile, die in `bright` stehen, bekommen je ein eigenes `paint({ snow: false })`;
 * dessen `color.setScalar(bright)` dimmt sie stufenlos, ohne neuen Shader. `lampLevel` läuft neben `lamps` und gilt Tag und Nacht;
 * `null` heißt gewöhnliche Lampe, die der Dunkelheit und dem Strom folgt.
 */
export type Fired<S> = Model<S> & {
  readonly bright: (state: S) => Readonly<Record<string, number>>;
  readonly lampLevel: (state: S) => readonly (number | null)[];
  readonly raum?: Raum<S>;
};
/** Innenraum eines Bauwerks, gezeichnet in dessen Maßen. Was hier steht, fehlt in `base` und `detail`. */
export type Raum<S> = {
  /** Lage bezogen auf das Bauwerk; der Zustand wird je Bild neu gefragt. */
  readonly plan: (state: () => S) => Omit<InteriorPlan, 'at'>;
  /** Hülle und Großes, auch von weitem da */
  readonly fest: Draw;
  /** Nur von vorn und aus der Nähe */
  readonly nah: Draw;
  /** Namen der Teile aus `parts`, die im Raum stehen. Glut gehört nicht dazu: Sie ist die Quelle. */
  readonly bewegt: readonly string[];
};

export const C = {
  ton: 0xb9643c, tonHell: 0xcf8257, tonDunkel: 0x985a3e, kalk: 0xd9b59c, russ: 0x2b1d19, ziegel: 0x9c5a42,
  alu: 0xb9bfc4, blech: 0x8d979c, eisen: 0x343a40, stahl: 0xb6c0c6, messing: 0xd6a244,
  holz: 0x9a6a3e, holzDunkel: 0x5f3f28, balken: 0x4a3224, kork: 0xc79a68, leder: 0x5d3324,
  creme: 0xf1e6cc, papier: 0xf6efdf, tinte: 0x2a2320, email: 0xdfe7e8, emailBlau: 0x2f5876, petrol: 0x2f7a78,
  sand: 0xe6cf9c, asche: 0x8e8a88, wachs: 0xf3e4c4, glut: 0xff7a2a, warm: 0xffa552, rot: 0xc8302a, schnee: 0xe6edf6,
} as const;
export const DRY: Opt = { snow: 0 };
/** Leuchtet auch bei Stromausfall: Es ist Feuer. */
export const FIRE = -1;

const A = new THREE.Color(), B = new THREE.Color();
/** Mischfarbe, linear gerechnet; `k` hellt auf oder dunkelt ab. */
export const mix = (a: number, b: number, t: number, k = 1): THREE.Color => A.set(a).clone().lerp(B.set(b), Math.min(1, Math.max(0, t))).multiplyScalar(k);
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });
/** Ort auf einem Kreis; Winkel 0 zeigt nach +z, π/2 nach +x. */
export const polar = (r: number, y: number, a: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
/** n + 1 Stützstellen von a bis b; ohne Angabe die ganzen Zahlen 0 … n */
export const steps = (n: number, a = 0, b = n): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

type Tone = number | THREE.Color;
export type GridOpt = Opt & {
  /** Farbe je Ecke, weich verlaufend. `color` nennt dazu den mittleren Ton, aus dem ein Innenraum sein Streulicht mischt; 0 heißt weiß. */
  shade?: (u: number, v: number) => THREE.Color;
  /** Farbe je Feld, mit harter Kante */
  cell?: (i: number, j: number) => Tone;
  skip?: (i: number, j: number) => boolean;
  /** auch die Rückseite zeichnen */
  both?: boolean;
  flip?: boolean;
  /** Fläche schließt sich in u: Naht glätten */
  closed?: boolean;
  /** Normalen aller Ecken glätten, die näher als dieses Maß beieinander liegen */
  weld?: number;
};
/** Gebogene Fläche über den Stützstellen us × vs. Schauseite ist u × v. */
export function grid(g: Geo, us: readonly number[], vs: readonly number[], at: (u: number, v: number) => V3, color: number, o: GridOpt = {}): void {
  const nu = us.length, nv = vs.length, p: number[] = [], idx: number[] = [], cells: Tone[] = [];
  for (const v of vs) for (const u of us) p.push(...at(u, v));
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
    if (o.skip?.(i, j)) continue;
    const a = j * nu + i, q = [a, a + 1, a + nu + 1, a, a + nu + 1, a + nu];
    for (const t of [q.slice(0, 3), q.slice(3)]) {
      const [x, y, z] = t as [number, number, number], d = (m: number, n: number) => Math.abs(p[m * 3]! - p[n * 3]!) + Math.abs(p[m * 3 + 1]! - p[n * 3 + 1]!) + Math.abs(p[m * 3 + 2]! - p[n * 3 + 2]!);
      if (d(x, y) < 1e-6 || d(y, z) < 1e-6 || d(z, x) < 1e-6) continue;
      idx.push(...(o.flip ? [x, z, y] : t));
      if (o.cell) cells.push(o.cell(i, j));
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  b.setIndex(idx);
  b.computeVertexNormals();
  if (o.closed) {
    const n = b.getAttribute('normal');
    for (let j = 0; j < nv; j++) {
      const a = j * nu, e = a + nu - 1, s = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, e)).normalize();
      n.setXYZ(a, s.x, s.y, s.z);
      n.setXYZ(e, s.x, s.y, s.z);
    }
  }
  if (o.weld) {
    const n = b.getAttribute('normal'), sum = new Map<string, THREE.Vector3>(), key = (i: number) => p.slice(i * 3, i * 3 + 3).map((q) => Math.round(q / o.weld!)).join();
    for (let i = 0; i < n.count; i++) { const k = key(i), s = sum.get(k) ?? new THREE.Vector3(); sum.set(k, s.add(new THREE.Vector3().fromBufferAttribute(n, i))); }
    for (let i = 0; i < n.count; i++) { const s = sum.get(key(i))!.clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  }
  const base = o.cell || (o.shade && !color) ? 0xffffff : color;
  if (o.shade) {
    const m = new THREE.Color(base);
    b.setAttribute('color', new THREE.Float32BufferAttribute(vs.flatMap((v) => us.flatMap((u) => { const c = o.shade!(u, v); return [c.r / m.r, c.g / m.g, c.b / m.b]; })), 3));
  }
  const f = b.toNonIndexed();
  if (o.cell) f.setAttribute('color', new THREE.Float32BufferAttribute(cells.flatMap((c) => { const q = A.set(c).toArray(); return [...q, ...q, ...q]; }), 3));
  g.add(f, 0, 0, 0, 1, 1, 1, base, o);
  if (o.both) {
    const back = f.clone();
    for (const name of ['position', 'normal', 'color']) {
      const q = back.getAttribute(name);
      if (!q) continue;
      for (let i = 0; i < q.count; i += 3) { const s = [q.getX(i), q.getY(i), q.getZ(i)] as const; q.setXYZ(i, q.getX(i + 1), q.getY(i + 1), q.getZ(i + 1)); q.setXYZ(i + 1, ...s); }
      if (name === 'normal') for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i));
    }
    g.add(back, 0, 0, 0, 1, 1, 1, base, o);
  }
}

export type P2 = readonly [number, number];
export type SpinOpt = Omit<GridOpt, 'shade' | 'closed'> & { at?: V3; seg?: number; from?: number; to?: number; soft?: boolean; shade?: (a: number, y: number, r: number) => THREE.Color; wave?: (a: number) => number };
/** Drehkörper. Profil (Radius, Höhe) außen von unten nach oben, innen von oben nach unten. */
export function spin(g: Geo, profile: readonly P2[], color: number, o: SpinOpt = {}): void {
  const { at: [x, y, z] = [0, 0, 0], seg = 24, from = 0, to = TAU, soft = false, shade, wave, ...rest } = o;
  const us = steps(seg, from, to), full = to - from > TAU - 1e-6;
  const part = (p: readonly P2[]) => grid(g, us, p.map((_, i) => i), (a, i) => { const [r, h] = p[i]!, k = r * (wave?.(a) ?? 1); return [x + Math.sin(a) * k, y + h, z + Math.cos(a) * k]; }, color, { ...rest, closed: full, ...(shade ? { shade: (a: number, i: number) => shade(a, p[i]![1], p[i]![0]) } : {}) });
  if (soft) part(profile);
  else for (let i = 1; i < profile.length; i++) part([profile[i - 1]!, profile[i]!]);
}
/** Kreisbogen aus Quaderquerschnitt: Bank, Steg, Schwelle. Ringstück von Winkel a bis b. */
export function arc(g: Geo, r0: number, r1: number, y0: number, y1: number, a: number, b: number, color: number, o: Opt & { seg?: number } = {}): void {
  spin(g, [[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]], color, { ...o, from: a, to: b, seg: o.seg ?? Math.max(2, Math.round((b - a) * 10)) });
  if (b - a < TAU - 1e-6) for (const [w, f] of [[a, false], [b, true]] as const) grid(g, [r0, r1], [y0, y1], (r, y) => polar(r, y, w), color, { ...o, flip: f });
}

/** Rohr entlang von Punkten. `twist` dreht die Längslinien, `cell(i, j)` malt darauf Ringel. */
export function pipe(g: Geo, pts: readonly V3[], r: number | ((s: number) => number), color: number, o: Opt & { seg?: number; twist?: number; cell?: (i: number, j: number) => Tone; caps?: boolean } = {}): void {
  const { seg = 8, twist = 0, cell, caps, ...rest } = o, P = pts.map((p) => new THREE.Vector3(...p)), n = P.length;
  const T = P.map((_, i) => P[Math.min(n - 1, i + 1)]!.clone().sub(P[Math.max(0, i - 1)]!).normalize());
  const N = [new THREE.Vector3(...(Math.abs(T[0]!.y) < 0.9 ? [0, 1, 0] : [1, 0, 0]) as [number, number, number])], len = [0];
  N[0]!.addScaledVector(T[0]!, -N[0]!.dot(T[0]!)).normalize();
  for (let i = 1; i < n; i++) { N.push(N[i - 1]!.clone().addScaledVector(T[i]!, -N[i - 1]!.dot(T[i]!)).normalize()); len.push(len[i - 1]! + P[i]!.distanceTo(P[i - 1]!)); }
  const rad = typeof r === 'number' ? () => r : r;
  const at = (a: number, i: number): V3 => {
    const w = a + twist * len[i]!, b = new THREE.Vector3().crossVectors(T[i]!, N[i]!), k = rad(len[i]!);
    return P[i]!.clone().addScaledVector(N[i]!, Math.cos(w) * k).addScaledVector(b, Math.sin(w) * k).toArray();
  };
  grid(g, steps(seg, 0, TAU), P.map((_, i) => i), at, color, { ...rest, closed: true, ...(cell ? { cell } : {}) });
  if (caps) for (const [i, f] of [[0, true], [n - 1, false]] as const) grid(g, steps(seg, 0, TAU), [0, 1], (a, v) => { const q = at(a, i), c = P[i]!; return [q[0] + (c.x - q[0]) * v, q[1] + (c.y - q[1]) * v, q[2] + (c.z - q[2]) * v]; }, color, { ...rest, flip: f });
}
/** Punkte eines Streckenzugs mit runden Ecken, gerade Stücke im Abstand `step` geteilt */
export function route(corners: readonly V3[], radius: number, step = 9, bend = 7): V3[] {
  const P = corners.map((p) => new THREE.Vector3(...p)), out: THREE.Vector3[] = [P[0]!];
  const straight = (to: THREE.Vector3) => { const a = out[out.length - 1]!.clone(), n = Math.max(1, Math.round(a.distanceTo(to) / step)); for (let i = 1; i <= n; i++) out.push(a.clone().lerp(to, i / n)); };
  for (let i = 1; i < P.length - 1; i++) {
    const c = P[i]!, a = P[i - 1]!.clone().sub(c).setLength(radius).add(c), b = P[i + 1]!.clone().sub(c).setLength(radius).add(c);
    straight(a);
    for (let k = 1; k <= bend; k++) { const t = k / bend; out.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(b, t * t)); }
  }
  straight(P[P.length - 1]!);
  return out.map((p) => p.toArray());
}

const shapeOf = (p: readonly P2[], holes: readonly (readonly P2[])[] = []): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
/** Platte mit beliebigem Umriss in der xy-Ebene, Dicke nach +z */
export function plate(p: readonly P2[], depth: number, holes?: readonly (readonly P2[])[]): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapeOf(p, holes), { depth, bevelEnabled: false, curveSegments: 1 });
  return g.index ? g.toNonIndexed() : g;
}
/** Flache Figur in der xy-Ebene, Schauseite +z */
export const flat = (p: readonly P2[], holes?: readonly (readonly P2[])[]): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeOf(p, holes), 1).toNonIndexed();
export const put = (g: Geo, q: THREE.BufferGeometry, x: number, y: number, z: number, color: number, o: Opt = {}): void => void g.add(q, x, y, z, 1, 1, 1, color, o);
export const circle = (r: number, x = 0, y = 0, n = 16): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
export const star = (r: number, inner = 0.5, n = 5, turn = 0): P2[] => Array.from({ length: n * 2 }, (_, i) => { const a = turn + (i / (n * 2)) * TAU, k = i % 2 ? r * inner : r; return [Math.sin(a) * k, Math.cos(a) * k]; });
export const bar = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Rechteck mit runden Ecken, Mitte im Ursprung */
export const rounded = (w: number, h: number, r: number, n = 5): P2[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], k) => Array.from({ length: n + 1 }, (_, i): P2 => { const a = ((k + i / n) * Math.PI) / 2; return [sx! * (w / 2 - r) + Math.cos(a) * r, sy! * (h / 2 - r) + Math.sin(a) * r]; }));

/** Strichzüge auf einem Feld 1 × 1,6. Nur, was hier gebraucht wird. */
const GLYPH: Record<string, readonly (readonly P2[])[]> = {
  '0': [[[0.5, 1.6], [0.23, 1.5], [0.09, 1.15], [0.09, 0.45], [0.23, 0.1], [0.5, 0], [0.77, 0.1], [0.91, 0.45], [0.91, 1.15], [0.77, 1.5], [0.5, 1.6]]],
  '1': [[[0.2, 1.2], [0.6, 1.6], [0.6, 0]]],
  '2': [[[0.08, 1.2], [0.3, 1.55], [0.7, 1.55], [0.9, 1.2], [0.7, 0.75], [0.08, 0], [0.95, 0]]],
  '-': [[[0.2, 0.8], [0.85, 0.8]]],
  F: [[[0.9, 1.6], [0.15, 1.6], [0.15, 0]], [[0.15, 0.85], [0.75, 0.85]]],
  R: [[[0.15, 0], [0.15, 1.6], [0.7, 1.6], [0.9, 1.2], [0.7, 0.8], [0.15, 0.8]], [[0.5, 0.8], [0.92, 0]]],
  O: [[[0.5, 1.6], [0.23, 1.5], [0.09, 1.15], [0.09, 0.45], [0.23, 0.1], [0.5, 0], [0.77, 0.1], [0.91, 0.45], [0.91, 1.15], [0.77, 1.5], [0.5, 1.6]]],
  S: [[[0.88, 1.35], [0.6, 1.6], [0.25, 1.55], [0.1, 1.2], [0.3, 0.9], [0.75, 0.7], [0.9, 0.35], [0.65, 0.03], [0.3, 0], [0.08, 0.25]]],
  T: [[[0.05, 1.6], [0.95, 1.6]], [[0.5, 1.6], [0.5, 0]]],
  E: [[[0.9, 1.6], [0.15, 1.6], [0.15, 0], [0.9, 0]], [[0.15, 0.85], [0.75, 0.85]]],
};
/** Aufdruck auf beliebiger Fläche: `at` bildet Schriftfeld (x nach rechts, y nach oben, Mitte 0) in den Raum ab. */
export function print(g: Geo, text: string, height: number, weight: number, at: (x: number, y: number) => V3, color: number, o: Opt = {}): void {
  const k = height / 1.6, pitch = 1.3;
  [...text].forEach((c, i) => {
    for (const line of GLYPH[c] ?? []) for (let j = 1; j < line.length; j++) {
      const p = ([x, y]: P2): P2 => [(x - 0.5 + (i - (text.length - 1) / 2) * pitch) * k, (y - 0.8) * k], [ax, ay] = p(line[j - 1]!), [bx, by] = p(line[j]!);
      const l = Math.hypot(bx - ax, by - ay), dx = ((bx - ax) / l) * weight * 0.5, dy = ((by - ay) / l) * weight * 0.5, e = 0.25;
      const q = [[ax - dx * e + dy, ay - dy * e - dx], [bx + dx * e + dy, by + dy * e - dx], [bx + dx * e - dy, by + dy * e + dx], [ax - dx * e - dy, ay - dy * e + dx]] as const;
      grid(g, [0, 1], [0, 1], (u, v) => at(...q[v ? (u ? 2 : 3) : u]!), color, { snow: 0, ...o });
    }
  });
}

/* ------------------------------------------------------ Wiederkehrendes */
/** Kleiner Drahtring in der xy-Ebene, viel leichter als `Geo.torus` */
export const loop = (g: Geo, r: number, t: number, x: number, y: number, z: number, color: number, o: Opt = {}): void => pipe(g, steps(9).map((i): V3 => { const a = (i / 9) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }), t, color, { seg: 4, snow: 0, ...o });
/** Stecknadel als Pfosten */
export function pin(g: Geo, x: number, y: number, z: number, h: number, color: number, r = 0.04): void {
  g.cyl(r, r, h, x, y, z, C.stahl, DRY, 5);
  g.ball(r * 3, x, y + h, z, color, { snow: 0.4 }, 5);
}
/** Eiszapfen, hängt von y herab */
export const icicle = (g: Geo, x: number, y: number, z: number, l: number): void => void g.cyl(0.05, 0, l, x, y - l, z, 0xcfe3f2, DRY, 5);
/** Tasse mit Henkel und Inhalt */
export function mug(g: Geo, x: number, y: number, z: number, color: number, inside = 0x5a2f1c): void {
  spin(g, [[0.09, 0], [0.12, 0.05], [0.12, 0.22]], color, { at: [x, y, z], seg: 9, soft: true, snow: 0 });
  g.cyl(0.115, 0.115, 0.012, x, y + 0.195, z, inside, DRY, 9);
  loop(g, 0.06, 0.018, x + 0.15, y + 0.12, z, color);
}
/** Spatz. Warme Füße, gute Laune. */
export function sparrow(g: Geo, x: number, y: number, z: number, ry: number, k = 1): void {
  g.at(x, y, z, ry, () => {
    g.ball(0.17, 0, 0.15, 0, 0x7a5a42, { snow: 0, sz: 1.25 }, 7);
    g.ball(0.14, 0, 0.14, 0.085, 0xd8c6ac, DRY, 6);
    g.ball(0.115, 0, 0.32, 0.12, 0x5e4433, DRY, 7);
    g.cone(0.035, 0.1, 0, 0.29, 0.24, 0x2a2320, { snow: 0, rx: Math.PI / 2 }, 5);
    g.box(0.1, 0.03, 0.22, 0, 0.17, -0.26, 0x4a3628, { snow: 0, rx: 0.4 });
    for (const s of [-1, 1]) g.box(0.03, 0.03, 0.02, s * 0.065, 0.335, 0.21, 0x14100e, DRY);
  }, k);
}
/** Trinkhalm als Rohr: Ringel folgen dem Rohr, an jeder Ecke ein Knick mit Falten. */
export function straw(g: Geo, corners: readonly V3[], o: { r?: number; bend?: number; a?: number; b?: number; seg?: number; step?: number } = {}): void {
  const { r = 0.3, bend = 0.8, a = C.petrol, b = C.creme, seg = 8, step = 0.8 } = o;
  pipe(g, route(corners, bend, step), r, a, { seg, twist: 0.9, caps: true, snow: 0.12, glow: 0.05, cell: (i) => (i % 4 < 2 ? a : b) });
}
/** Falten am Knick eines Trinkhalms, gehören in `detail` */
export function pleats(g: Geo, corners: readonly V3[], r = 0.3, bend = 0.8): void {
  for (let i = 1; i < corners.length - 1; i++) {
    const p = route(corners.slice(i - 1, i + 2), bend, 99).slice(1, 9);
    pipe(g, p.flatMap((q, k) => (k ? [[(q[0] + p[k - 1]![0]) / 2, (q[1] + p[k - 1]![1]) / 2, (q[2] + p[k - 1]![2]) / 2] as V3, q] : [q])), (s) => r * (Math.round(s / (bend * 0.11)) % 2 ? 1.05 : 1.3), C.creme, { seg: 8, snow: 0 });
  }
}
