import * as THREE from 'three';
import { TAU, smooth } from '../../core/math.ts';
import { Geo } from '../geo.ts';
import { ANKLE, B, HIP, LEG, NECK, SHOULDER, SHOULDER_X, UPPER } from './skeleton.ts';

/** 0 nah, 1 mittel, 2 fern */
export type Detail = 0 | 1 | 2;
/** Farbtopf eines Bauteils. Steht im dritten Wert von `aMat`, den Figuren sonst nicht brauchen. */
export const TINT = { none: 0, skin: 1, hair: 2, hat: 3, hatTrim: 4, coat: 5, trim: 6, neck: 7, legs: 8, shoes: 9, gloves: 10, extra: 11 } as const;
export type Tint = keyof typeof TINT;
/** Woran ein Bauteil hängt; „torso“, „arm“ und „leg“ biegen weich über ein Gelenk, „drape“ liegt über Schultern und Oberarmen. */
export type Hang = 'torso' | 'hips' | 'chest' | 'head' | 'eyes' | 'browL' | 'browR' | 'mouth' | 'open' | 'armL' | 'armR' | 'handL' | 'handR' | 'legL' | 'legR' | 'footL' | 'footR' | 'tip' | 'scarf' | 'drape' | `b${number}`;
export type Layer = { readonly hang: Hang; readonly key: string; readonly make: (g: Geo, d: Detail) => void };

const RING = [12, 7, 6] as const;
/**
 * Drechselteil: Ringe von unten nach oben, [Höhe, Radius, Versatz z, Radius z / Radius x].
 * Die Kanten sind weich, wie lackiertes Holz.
 */
export type Row = readonly [y: number, r: number, z?: number, flat?: number];
export function loft(rows: readonly Row[], seg: number, flat = 1): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (const [y, r, z = 0, f = flat] of rows)
    for (let i = 0; i < seg; i++) {
      const a = ((i + 0.5) / seg) * TAU;
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r * f + z);
    }
  for (let k = 0; k + 1 < rows.length; k++)
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i, b = k * seg + ((i + 1) % seg), c = a + seg, d = b + seg;
      if (rows[k]![1] > 1e-4) idx.push(a, b, d);
      if (rows[k + 1]![1] > 1e-4) idx.push(a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
export const turned = (g: Geo, d: Detail, rows: readonly Row[], color = 0xffffff, o: { x?: number; y?: number; z?: number; flat?: number; seg?: number; rx?: number; rz?: number; ry?: number } = {}): void => {
  g.add(loft(rows, Math.max(4, Math.round(RING[d] * (o.seg ?? 1))), o.flat), o.x ?? 0, o.y ?? 0, o.z ?? 0, 1, 1, 1, color, { rx: o.rx, rz: o.rz, ry: o.ry });
};
/** Radius eines Profils in der Höhe y */
export const radius = (rows: readonly Row[], y: number): number => {
  for (let i = 1; i < rows.length; i++) {
    const [a, r] = rows[i - 1]!, [b, s] = rows[i]!;
    if (y <= b) return r + ((s - r) * Math.max(0, y - a)) / (b - a || 1);
  }
  return rows[rows.length - 1]![1];
};
/** Kugelschale ohne Gesicht: Haare, Kapuzen. `gap` ist der halbe Ausschnitt vorn in Radiant. */
export const shell = (seg: number, gap: number, from: number, to: number): THREE.BufferGeometry => {
  const g = new THREE.SphereGeometry(1, seg, Math.max(3, Math.round(seg * 0.45)), Math.PI / 2 + gap, TAU - gap * 2, from * Math.PI, (to - from) * Math.PI);
  return g.toNonIndexed();
};

/** Bauteil mit gemeinsamen Ecken, einmal gebaut und für alle wiederverwendet */
export type Chunk = { n: number; pos: Float32Array; nor: Float32Array; col: Float32Array; glow: Float32Array; tint: Uint8Array; skin: Uint8Array; index: Uint16Array };

const HOLDS: Partial<Record<Hang, number>> = { hips: B.hips, chest: B.chest, head: B.head, eyes: B.eyes, browL: B.browL, browR: B.browR, mouth: B.mouth, open: B.open, handL: B.foreL, handR: B.foreR, footL: B.footL, footR: B.footR, tip: B.tip, scarf: B.scarf };
/** Zwei Knochen und der Anteil des zweiten */
function weigh(hang: Hang, x: number, y: number, z: number, out: Uint8Array, i: number): void {
  let a: number, b: number, w = 0;
  if (hang === 'torso') {
    a = B.hips;
    // Ein gehobenes Knie reicht bis 0,32: Dort folgt der Stoff schon ganz dem Saum.
    if (y < 0.45) {
      b = B.skirt;
      w = smooth(0.45, 0.36, y);
    } else {
      b = B.chest;
      w = smooth(0.45, 0.59, y);
    }
  } else if (hang === 'armL' || hang === 'armR') {
    a = hang === 'armL' ? B.armL : B.armR;
    b = a + 1;
    w = smooth(SHOULDER - UPPER + 0.045, SHOULDER - UPPER - 0.045, y);
  } else if (hang === 'drape') {
    a = z > 0 ? B.drapeF : B.drapeB;
    b = a + (x > 0 ? 1 : 2);
    w = smooth(0.06, 0.2, Math.abs(x));
  } else if (hang === 'legL' || hang === 'legR') {
    a = hang === 'legL' ? B.thighL : B.thighR;
    b = a + 1;
    w = smooth(HIP - LEG + 0.045, HIP - LEG - 0.045, y);
  } else a = b = hang.startsWith('b') && HOLDS[hang] === undefined ? +hang.slice(1) : HOLDS[hang]!;
  out[i] = a;
  out[i + 1] = b;
  out[i + 2] = Math.round(w * 255);
}

const store = new Map<string, Chunk>();
export function chunk(layer: Layer, d: Detail): Chunk {
  const key = `${layer.hang}/${layer.key}/${d}`;
  let c = store.get(key);
  if (!c) store.set(key, (c = weld(layer, d)));
  return c;
}
/** Gleiche Ecken zusammenlegen: Die Körper aus Geo sind glatt, das spart zwei Drittel. */
function weld(layer: Layer, d: Detail): Chunk {
  const g = new Geo();
  g.snow = 0;
  g.q = 0;
  // Dieselbe Bauanleitung für nah und mittel: Kugeln und Ringe bekommen nur so viele Flächen, wie man sieht.
  const ball = g.ball.bind(g), fine = [0.74, 0.7, 0.7][d]!;
  g.ball = (r, x, y, z, c, o, n = 10) => ball(r, x, y, z, c, o, Math.max(4, Math.round(n * fine)));
  g.torus = (r, t, x, y, z, c, o) => g.add(new THREE.TorusGeometry(1, t / r, d ? 3 : 4, d ? 6 : 12).toNonIndexed(), x, y, z, r, r, r, c, o);
  layer.make(g, d);
  const b = g.build(), p = b.getAttribute('position').array, n = b.getAttribute('normal').array, c = b.getAttribute('color').array, m = b.getAttribute('aMat').array;
  const from: number[] = [], index: number[] = [], total = p.length / 3, W = 11;
  // Gerundete Werte je Ecke, dazu eine offene Streutabelle mit den Nummern der verschiedenen Ecken
  const keys = new Float64Array(total * W), size = 2 ** Math.ceil(Math.log2(total * 2 + 1)), slots = new Int32Array(size).fill(-1);
  const same = (x: number, y: number): boolean => {
    for (let q = 0; q < W; q++) if (keys[x * W + q] !== keys[y * W + q]) return false;
    return true;
  };
  for (let i = 0; i < total; i++) {
    const a = i * 3, k = i * W;
    for (let q = 0; q < 3; q++) {
      keys[k + q] = Math.round(p[a + q]! * 4000);
      keys[k + 3 + q] = Math.round(n[a + q]! * 40);
      keys[k + 6 + q] = Math.round(c[a + q]! * 900);
    }
    keys[k + 9] = Math.round(m[i * 4 + 1]! * 9);
    keys[k + 10] = Math.round(m[i * 4 + 2]!);
    let h = 7;
    for (let q = 0; q < W; q++) h = Math.imul(h ^ keys[k + q]!, 0x9e3779b1);
    let s = (h ^ (h >>> 15)) & (size - 1);
    while (slots[s]! >= 0 && !same(from[slots[s]!]!, i)) s = (s + 1) & (size - 1);
    if (slots[s]! < 0) slots[s] = from.push(i) - 1;
    index.push(slots[s]!);
  }
  const N = from.length, out: Chunk = { n: N, pos: new Float32Array(N * 3), nor: new Float32Array(N * 3), col: new Float32Array(N * 3), glow: new Float32Array(N), tint: new Uint8Array(N), skin: new Uint8Array(N * 4), index: new Uint16Array(index.length) };
  from.forEach((i, v) => {
    for (let k = 0; k < 3; k++) {
      out.pos[v * 3 + k] = p[i * 3 + k]!;
      out.nor[v * 3 + k] = n[i * 3 + k]!;
      out.col[v * 3 + k] = c[i * 3 + k]!;
    }
    out.glow[v] = m[i * 4 + 1]!;
    out.tint[v] = m[i * 4 + 2]!;
    weigh(layer.hang, p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!, out.skin, v * 4);
  });
  // Entartete Dreiecke an Polen weglassen
  let q = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [x, y, z] = [index[i]!, index[i + 1]!, index[i + 2]!];
    if (x === y || y === z || x === z) continue;
    out.index[q++] = x;
    out.index[q++] = y;
    out.index[q++] = z;
  }
  out.index = out.index.slice(0, q);
  return out;
}

export type Shape = { readonly girth: number; readonly head: number };
const LIN = new THREE.Color();
/** Alle Schichten zu einem Netz zusammenlegen, gefärbt und auf den Körperbau gebracht. */
export function bake(layers: readonly Layer[], colors: Partial<Record<Tint, number>>, d: Detail, shape: Shape, beast = false): THREE.BufferGeometry {
  const parts = layers.map((l) => [l, chunk(l, d)] as const);
  const nv = parts.reduce((s, [, c]) => s + c.n, 0), ni = parts.reduce((s, [, c]) => s + c.index.length, 0);
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), mat = new Float32Array(nv * 4), skin = new Uint8Array(nv * 4), index = new Uint32Array(ni);
  const pots = new Float32Array(36).fill(1);
  for (const k in colors) {
    LIN.set(colors[k as Tint]!);
    pots.set([LIN.r, LIN.g, LIN.b], TINT[k as Tint] * 3);
  }
  const { girth: G, head: H } = shape, arm = SHOULDER_X * (0.4 + 0.6 * G);
  let v = 0, at = 0;
  for (const [l, c] of parts) {
    const h = l.hang, headed = h === 'head' || h === 'eyes' || h === 'browL' || h === 'browR' || h === 'mouth' || h === 'open' || h === 'tip', side = h.endsWith('L') ? 1 : -1;
    const armed = h.startsWith('arm') || h.startsWith('hand'), legged = h.startsWith('leg') || h.startsWith('foot');
    for (let i = 0; i < c.index.length; i++) index[at + i] = c.index[i]! + v;
    at += c.index.length;
    for (let i = 0; i < c.n; i++, v++) {
      let x = c.pos[i * 3]!, y = c.pos[i * 3 + 1]!, z = c.pos[i * 3 + 2]!, shade = 1;
      if (beast) shade = 0.72 + 0.28 * smooth(-0.9, 0.3, c.nor[i * 3 + 1]!);
      else if (headed) {
        shade = 1 - 0.12 * smooth(0.93, 0.85, y);
        x *= H;
        y = NECK + (y - NECK) * H;
        z *= H;
      } else if (armed) {
        const t = 0.7 + 0.3 * G;
        x = side * arm + (x - side * SHOULDER_X) * t;
        z *= t;
      } else if (legged) {
        const t = 0.75 + 0.25 * G;
        shade = 1 - 0.4 * smooth(0.16, 0.34, y);
        x = side * 0.075 + (x - side * 0.075) * t;
        if (y > ANKLE) z *= t;
      } else {
        shade = 1 - 0.2 * smooth(0.5, 0.24, y);
        const t = 1 + (G - 1) * (1 - 0.6 * smooth(0.66, 0.79, y));
        x *= t;
        // Vorn wird der Überwurf mit dem Bauch kaum tiefer: Die Arme sind bei allen gleich lang, sonst blieben die Hände darunter stecken.
        z *= h === 'drape' && z > 0 ? 0.75 + t / 4 : t;
      }
      pos[v * 3] = x;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = z;
      const q = c.tint[i]! * 3;
      for (let k = 0; k < 3; k++) {
        nor[v * 4 + k] = Math.round(c.nor[i * 3 + k]! * 127);
        col[v * 4 + k] = Math.min(65535, Math.round(c.col[i * 3 + k]! * pots[q + k]! * shade * 65535));
        skin[v * 4 + k] = c.skin[i * 4 + k]!;
      }
      col[v * 4 + 3] = 65535;
      mat[v * 4 + 1] = c.glow[i]!;
      mat[v * 4 + 2] = 5;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
  g.setAttribute('aSkin', new THREE.BufferAttribute(skin, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
