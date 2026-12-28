import * as THREE from 'three';
import { TAU, makeRng, noise2 } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Draw, InteriorPlan, Level } from '../../contract.ts';
import type { LampSpot, Model, V3, WindowSpot } from '../../model.ts';

/** Baukasten des Bergdorfs: Farben, Schneekissen, Bretter, Trockenmauern. */
export const C = {
  putz: 0xf0e7d4, holz: 0x7a5236, holzHell: 0xa8743f, holzDunkel: 0x4a2f20, schindel: 0x6f5a49, schindelRot: 0x8c3f30,
  stein: 0x8a8279, steinDunkel: 0x6a635c, steinWarm: 0x9c8e7c, eisen: 0x2c3136, messing: 0xe2b64c, kupfer: 0xc8703a,
  schnee: 0xe6edf6, tritt: 0xb9c0cb, eis: 0xb4dcee, stroh: 0xd9b45c, heu: 0xb9a04e, kaese: 0xe9a93a, leinen: 0xefe4cc, warm: 0xffb765, glut: 0xff8a2c, feuer: 0xff9a4a, tanne: 0x2c5b34,
} as const;
/** Darauf bleibt kein Schnee liegen. */
export const DRY: Opt = { snow: 0 };
export const STEINE = [0x8a8279, 0x7a736b, 0x9a9083, 0x857a6c, 0x6f6962] as const;

/** Bauwerk ohne die Felder, die es nicht braucht */
export const model = <S>(m: Pick<Model<S>, 'name' | 'area' | 'base' | 'detail'> & Partial<Model<S>>): Model<S> => ({ parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [], ...m });
export const lampAt = (x: number, y: number, z: number, r: number, power: number, color: number = C.warm): LampSpot => ({ x, y, z, r, color, power });
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/** Was unter dem Raumlicht liegt, in Ortskoordinaten des Bauwerks: feste Innenhaut, Einrichtung für die Nähe und die Namen der bewegten Teile darin */
export type Raum = { readonly plan: readonly InteriorPlan[]; readonly fest: Draw; readonly nah: Draw; readonly bewegt: readonly string[]; /** Wie stark sein Feuer nach draußen scheint. Ohne Angabe immer, wenn es dunkel ist. */ readonly feuer?: Level };

/** Geländehöhe relativ zum Fußpunkt, in Ortskoordinaten */
export type Ground = (x: number, z: number) => number;

/* -------------------------------------------------------------- Körper */
const own = (pos: readonly number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
};
/** Drehkörper aus (Radius, Höhe) von unten nach oben */
export function turned(g: Geo, p: readonly (readonly [number, number])[], x: number, y: number, z: number, color: number, o?: Opt, seg = 12): void {
  const t = new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg).toNonIndexed();
  g.add(t, x, y, z, 1, 1, 1, color, o);
  t.dispose();
}
/** Umriss in der xy-Ebene, um `depth` nach +z gezogen */
export function slab(g: Geo, p: readonly (readonly [number, number])[], depth: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  const e = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), { depth, bevelEnabled: false, curveSegments: 1 });
  const t = e.index ? e.toNonIndexed() : e;
  g.add(t, x, y, z, 1, 1, 1, color, o);
  t.dispose();
}
/** Weiches Schneekissen; y ist die Unterkante, die Fläche liegt in xz. */
export function snowPad(g: Geo, w: number, d: number, t: number, x: number, y: number, z: number, o: Opt & { n?: number; seed?: number } = {}): void {
  const n = o.n ?? 20, seed = o.seed ?? 3, e = Math.min(w, d) / 2;
  // Ringe: Abstand vom Rand und Höhe
  const rings = [[0, 0], [-0.1 * t, 0.42 * t], [Math.min(0.28 * t, e * 0.3), 0.86 * t], [Math.min(0.95 * t, e * 0.75), t]] as const;
  const at = (k: number, i: number): V3 => {
    const a = ((i % n) / n) * Math.PI * 2 + Math.PI / n, c = Math.cos(a), s = Math.sin(a), q = 0.16;
    const [inset, h] = rings[k]!;
    const wob = 1 + (noise2(c * 2.2 + seed * 7.3, s * 2.2 + seed * 3.1) - 0.5) * 0.09;
    return [Math.sign(c) * Math.abs(c) ** q * (w / 2 - inset) * wob, h * (k > 1 ? 0.8 + 0.4 * noise2(c * 1.8 + seed, s * 1.8 + 9) : 1), Math.sign(s) * Math.abs(s) ** q * (d / 2 - inset) * wob];
  };
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) p.push(...at(k, i), ...at(k + 1, i), ...at(k + 1, i + 1), ...at(k, i), ...at(k + 1, i + 1), ...at(k, i + 1));
    p.push(...at(3, i), 0, t * 1.04, 0, ...at(3, i + 1));
  }
  const b = own(p);
  g.add(b, x, y, z, 1, 1, 1, C.schnee, o);
  b.dispose();
}
/** Vierecke aus Eckpunkten, gegen den Uhrzeigersinn von vorn gesehen */
export function quads(g: Geo, list: readonly (readonly [V3, V3, V3, V3])[], color: number, o?: Opt): void {
  const b = own(list.flatMap(([a, c, d, e]) => [...a, ...c, ...d, ...a, ...d, ...e]));
  g.add(b, 0, 0, 0, 1, 1, 1, color, o);
  b.dispose();
}

/** Ein Dreieck, gegen den Uhrzeigersinn von vorn gesehen */
export function tris(g: Geo, p: readonly [V3, V3, V3], color: number, o: Opt = DRY): void {
  const b = own(p.flat());
  g.add(b, 0, 0, 0, 1, 1, 1, color, o);
  b.dispose();
}

const STAB = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).rotateX(Math.PI / 2).toNonIndexed();
/** Dünner Stab wie `Geo.beam`, vier Seiten ohne Deckel: ein Drittel der Dreiecke */
export function stab(g: Geo, a: V3, b: V3, r: number, color: number, o: Opt = DRY): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  g.add(STAB, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
const RINGE = new Map<string, THREE.BufferGeometry>();
/** Ring wie `Geo.torus` für kleine Griffe und Reifen, mit 60 statt 216 Dreiecken */
export function reif(g: Geo, r: number, tube: number, x: number, y: number, z: number, color: number, o: Opt = DRY): void {
  const key = (tube / r).toFixed(2);
  let q = RINGE.get(key);
  if (!q) RINGE.set(key, (q = new THREE.TorusGeometry(1, tube / r, 3, 10).toNonIndexed()));
  g.add(q, x, y, z, r, r, r, color, o);
}
const SCHEIBEN = new Map<number, THREE.BufferGeometry>();
/** Runder Aufdruck, Schauseite +z vor der Drehung */
export function scheibe(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = DRY, seg = 6): void {
  let q = SCHEIBEN.get(seg);
  if (!q) SCHEIBEN.set(seg, (q = new THREE.CircleGeometry(1, seg).toNonIndexed()));
  g.add(q, x, y, z, r, r, 1, color, o);
}
/** Wirre Halme auf einem Fleck von rund 1 × 1, Oberseite nach +y, zwei Dreiecke je Halm */
let halm: THREE.BufferGeometry | undefined;
export function halme(g: Geo, x: number, y: number, z: number, s: number, color: number, o: Opt = DRY): void {
  if (!halm) {
    const pos: number[] = [], col: number[] = [], r = makeRng(23);
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU, q = Math.sqrt(r()) * 0.42, w = r() * TAU, l = r.range(0.2, 0.38), c = Math.cos(w), n = Math.sin(w), cx = Math.cos(a) * q, cz = Math.sin(a) * q, h = r() * 0.1, t = r.range(-0.12, 0.12), b = 0.016;
      const p = (u: number, v: number): V3 => [cx + c * u * l - n * v * b, h + Math.abs(t) + u * t, cz + n * u * l + c * v * b];
      pos.push(...p(-1, -1), ...p(1, 1), ...p(1, -1), ...p(-1, -1), ...p(-1, 1), ...p(1, 1));
      const k = r.range(0.62, 1.25);
      for (let j = 0; j < 18; j++) col.push(k);
    }
    halm = own(pos);
    halm.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  g.add(halm, x, y, z, s, s, s, color, o);
}

/* --------------------------------------------------------------- Dächer */
/** Satteldach aus zwei Platten, First entlang z. `y` ist die Traufe, `h` die Firsthöhe darüber. */
export function gable(g: Geo, span: number, len: number, h: number, y: number, z: number, color: number, o: Opt & { t?: number; snow2?: number; x?: number } = {}): void {
  const t = o.t ?? 0.1, L = Math.hypot(span / 2, h), a = Math.atan2(h, span / 2), x = o.x ?? 0;
  for (const s of [-1, 1]) {
    const cx = x + (s * span) / 4, cy = y + h / 2;
    g.box(L + 0.04, t, len, cx - s * 0.01, cy - t / 2, z, color, { ...o, rz: -s * a });
    if (o.snow2) snowPad(g, L * 0.94, len - 0.12, o.snow2, cx - s * L * 0.02 + s * Math.sin(a) * t * 0.5, cy + Math.cos(a) * t * 0.5, z, { rz: -s * a, seed: s + len });
  }
}
/** Schindelreihen auf der freien Kante und den Stirnseiten eines `gable` */
export function shingles(g: Geo, span: number, len: number, h: number, y: number, z: number, colors: readonly number[], x0 = 0): void {
  const L = Math.hypot(span / 2, h), a = Math.atan2(h, span / 2), n = Math.round(len / 0.2);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const l = 0.3 + noise2(i * 1.7, s * 5 + len) * 0.12, c = L - l / 2 + 0.05;
      g.box(l, 0.035, len / n - 0.012, x0 + s * Math.cos(a) * c + s * Math.sin(a) * 0.05, y + h - Math.sin(a) * c + 0.035, z + ((i + 0.5) / n - 0.5) * len, colors[(i * 7 + (s > 0 ? 1 : 0)) % colors.length]!, { rz: -s * a, snow: 0.25 });
    }
}
export function icicles(g: Geo, a: V3, b: V3, n: number, max: number, seed = 1): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.2 + noise2(i * 3.1, seed) * 0.6) / n, l = max * (0.25 + 0.75 * noise2(i * 2.3 + seed * 11, 4.5));
    g.cone(0.018 + l * 0.06, -l, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0xcfe3f2, DRY, 5);
  }
}

/* --------------------------------------------------------------- Stein */
/** Feldsteine auf einer Wandfläche. Ursprung unten links von vorn gesehen, Wand blickt nach +z. */
export function fieldstones(g: Geo, w: number, h: number, seed: number, o: { size?: number; out?: number } = {}): void {
  const s = o.size ?? 0.26, rows = Math.max(1, Math.round(h / (s * 0.72))), rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = 0;
    for (let i = 0; x < w - 0.05; i++) {
      const l = Math.min(w - x, s * (0.8 + noise2(i * 2.7 + seed, r * 3.9 + seed) * 1.1));
      const k = noise2(i * 5.3 + seed * 2, r * 1.9);
      stone(g, l - 0.025, rh - 0.022, (o.out ?? 0.05) + k * 0.035, x + l / 2, r * rh, 0, STEINE[Math.floor(k * 4.99)]!, (k - 0.5) * 0.07);
      x += l;
    }
  }
}
/** Buckelstein ohne Rückseite: zehn Dreiecke */
let hump: THREE.BufferGeometry | undefined;
export function stone(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, rz = 0, o: Opt = {}): void {
  if (!hump) {
    const a: V3[] = [[-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0]], b: V3[] = [[-0.36, 0.15, 1], [0.36, 0.15, 1], [0.36, 0.85, 1], [-0.36, 0.85, 1]];
    const p: number[] = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; p.push(...a[i]!, ...a[j]!, ...b[j]!, ...a[i]!, ...b[j]!, ...b[i]!); }
    p.push(...b[0]!, ...b[1]!, ...b[2]!, ...b[0]!, ...b[2]!, ...b[3]!);
    hump = own(p);
  }
  g.add(hump, x, y, z, w, h, d, color, { snow: 0.7, rz, ...o });
}

export type WallPoint = { readonly x: number; readonly z: number; readonly top: number };
const THICK = 0.32, COURSE = 0.2;
/** Kern und Decksteine einer Trockenmauer. Die Sichtseite liegt rechts der Laufrichtung, der Fuß folgt dem Gelände. */
export function wallCore(g: Geo, pts: readonly WallPoint[], ground: Ground): void {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, ry = Math.atan2(nx, nz);
    const foot = Math.min(...[a, b].flatMap((p) => [0, THICK].map((o) => ground(p.x + nx * o, p.z + nz * o)))) - 0.25, top = (a.top + b.top) / 2;
    if (top - foot < 0.3) continue;
    g.box(l + 0.08, top - foot - 0.08, THICK, (a.x + b.x) / 2, foot, (a.z + b.z) / 2, C.steinDunkel, { ry, snow: 0.4 });
    g.box(l + 0.02, 0.13, THICK + 0.14 + (i % 2) * 0.009, (a.x + b.x) / 2, top - 0.1 + (i % 2) * 0.005, (a.z + b.z) / 2, STEINE[(i * 3) % 5]!, { ry, rz: Math.atan2(b.top - a.top, l) });
  }
}
/** Steine der Sichtseite in durchlaufenden Lagen, unabhängig von den Stützpunkten der Mauer */
export function wallStones(g: Geo, pts: readonly WallPoint[], ground: Ground, seed: number): void {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z));
  const len = cum[cum.length - 1]!, high = Math.max(...pts.map((p) => p.top)), low = Math.min(...pts.map((p) => ground(p.x, p.z))) - 3;
  const at = (s: number): readonly [number, number, number] => { let i = 1; while (i < pts.length - 1 && cum[i]! < s) i++; const a = pts[i - 1]!, b = pts[i]!, t = (s - cum[i - 1]!) / (cum[i]! - cum[i - 1]!); return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, Math.min(a.top, b.top)]; };
  for (let r = 0, y = high - 0.1 - COURSE; y > low; r++, y -= COURSE)
    for (let s = noise2(r * 3.3, seed) * -0.2, i = 0; s < len; i++) {
      const k = noise2(i * 5.3 + seed, r * 3.7), l = 0.26 + noise2(i * 2.7 + seed, r * 3.9) * 0.34, s0 = Math.max(0, s), s1 = Math.min(len, s + l);
      s += l;
      if (s1 - s0 < 0.08) continue;
      const [ax, az, at0] = at(s0), [bx, bz, at1] = at(s1), w = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / w, nz = (bx - ax) / w, x = (ax + bx) / 2 + nx * (THICK / 2 - 0.02), z = (az + bz) / 2 + nz * (THICK / 2 - 0.02);
      if (y > Math.min(at0, at1) - 0.08 || y + COURSE < ground(x + nx * 0.05, z + nz * 0.05)) continue;
      stone(g, w - 0.022, COURSE - 0.02, 0.05 + k * 0.05, x, y, z, STEINE[Math.floor(noise2(i * 7.1, r * 5.3 + seed) * 4.99)]!, (k - 0.5) * 0.08, { ry: Math.atan2(nx, nz), snow: 0.3 });
    }
}

/* ---------------------------------------------------------------- Holz */
/** Bretterwand in der xy-Ebene mit Fugen; x,y ist die linke untere Ecke. */
export function planks(g: Geo, w: number, h: number, x: number, y: number, z: number, colors: readonly number[], o: Opt & { size?: number; upright?: boolean; d?: number } = {}): void {
  const s = o.size ?? 0.2, d = o.d ?? 0.05, n = Math.max(1, Math.round((o.upright ? w : h) / s)), k = (o.upright ? w : h) / n;
  for (let i = 0; i < n; i++) {
    const c = colors[Math.floor(noise2(i * 3.3 + x * 5, y * 3 + z) * colors.length * 0.999)]!;
    if (o.upright) g.box(k - 0.015, h, d, x + (i + 0.5) * k, y, z, c, o);
    else g.box(w, k - 0.015, d, x + w / 2, y + i * k, z, c, o);
  }
}
/** Gestapelte Scheite, Stirnseiten nach +z; x,y ist unten links. */
export function logs(g: Geo, w: number, h: number, depth: number, x: number, y: number, z: number, seed: number, r = 0.085): void {
  const rows = Math.floor(h / (r * 1.78)), n = Math.floor(w / (r * 2));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n - (j % 2); i++) {
      const k = noise2(i * 4.1 + seed, j * 2.7 + seed), q = r * (0.86 + k * 0.2);
      g.cyl(q, q, depth, x + r * (1 + (j % 2)) + i * r * 2 + (w - n * r * 2) / 2, y + r + j * r * 1.78 - depth / 2, z, [0xe3b866, 0xd9a955, 0xecc77d][Math.floor(k * 2.99)]!, { rx: Math.PI / 2, ry: 0, snow: 0.3 }, 6);
    }
}

/* -------------------------------------------------------------- Lichter */
/** Eislaterne: Eimereis mit Kerze */
export function iceLantern(g: Geo, x: number, y: number, z: number, s = 1): void {
  g.cyl(0.13 * s, 0.16 * s, 0.24 * s, x, y, z, 0xffcf96, { glow: 1.5, snow: 0 }, 8);
  g.torus(0.135 * s, 0.03 * s, x, y + 0.24 * s, z, C.eis, { rx: Math.PI / 2, snow: 0.3, glow: 0.5 });
}
/** Hängelaterne; y ist der Aufhängepunkt. */
export function lantern(g: Geo, x: number, y: number, z: number, s = 1): void {
  g.cone(0.15 * s, 0.12 * s, x, y - 0.14 * s, z, C.eisen, { snow: 0.6 }, 6);
  g.cyl(0.1 * s, 0.085 * s, 0.24 * s, x, y - 0.38 * s, z, 0xffc070, { glow: 3.4, snow: 0 }, 6);
  g.cyl(0.11 * s, 0.11 * s, 0.03 * s, x, y - 0.41 * s, z, C.eisen, DRY, 6);
}
/** Laternenpfahl am Hangweg; Arm nach +x */
export function wayLamp(g: Geo, x: number, y: number, z: number, ry: number, h = 1.55): void {
  g.at(x, y, z, ry, () => {
    g.cyl(0.045, 0.065, h + 0.4, 0, -0.4, 0, C.holzDunkel, {}, 6);
    g.beam([0, h - 0.06, 0], [0.32, h - 0.02, 0], 0.028, C.holzDunkel);
    lantern(g, 0.28, h - 0.04, 0);
  });
}
