import * as THREE from 'three';
import { kasten } from './huelle.ts';
import { ablegen, packen } from './kopie.ts';
import { STUFF, type Stuff } from './surface.ts';

export type Opt = { ry?: number; rx?: number; rz?: number; snow?: number; glow?: number; q?: number; sx?: number; sy?: number; sz?: number; stuff?: Stuff };
/** Ein Bauteil, bevor es ins Netz eingeht. `size` ist seine zweitgrößte Ausdehnung in Welteinheiten. */
export type Part = { shape: THREE.BufferGeometry; at: THREE.Matrix4; r: number; g: number; b: number; snow: number; glow: number; q: number; stuff: number; size: number; bund?: Bund };
/** Alles vom selben Bund gehört zusammen: Es bleibt oder fehlt gemeinsam, etwa das Fachwerk eines Hauses. `weite`: So dick wirkt es als Ganzes, wenn seine Teile zusammen viel breiter sind als jedes für sich, etwa Gitterwerk. */
export type Bund = { readonly weite?: number };

const cache = new Map<string, THREE.BufferGeometry>();
const unit = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    cache.set(key, g);
  }
  return g;
};
const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), N3 = new THREE.Matrix3();

/** Maserung folgt der längsten Kante: Pfosten senkrecht, Bretter waagerecht. */
function code(s: Stuff, m: THREE.Matrix4): number {
  if (s !== 'holz') return STUFF[s];
  const e = m.elements;
  const l = [0, 4, 8].map((k) => Math.hypot(e[k]!, e[k + 1]!, e[k + 2]!)), top = Math.max(...l), k = l.indexOf(top) * 4;
  return Math.abs(e[k + 1]!) > 0.7 * top ? 2 : 1;
}
function sizeOf(shape: THREE.BufferGeometry, m: THREE.Matrix4): number {
  const b = kasten(shape), e = m.elements;
  const x = (b.max.x - b.min.x) * Math.hypot(e[0]!, e[1]!, e[2]!), y = (b.max.y - b.min.y) * Math.hypot(e[4]!, e[5]!, e[6]!), z = (b.max.z - b.min.z) * Math.hypot(e[8]!, e[9]!, e[10]!);
  return x + y + z - Math.max(x, y, z) - Math.min(x, y, z);
}

/** Welche Ecken einer Form wirklich verschieden sind (`pick`), und je Dreiecksecke, welche davon gilt (`index`) */
type Corners = { readonly pick: Uint32Array; readonly index: Uint32Array };
const corners = new WeakMap<THREE.BufferGeometry, Corners>();
export function cornersOf(shape: THREE.BufferGeometry): Corners {
  const old = corners.get(shape);
  if (old) return old;
  const lists = ['position', 'normal', 'color'].flatMap((k) => shape.getAttribute(k)?.array ?? []), n = lists[0]!.length / 3;
  const size = 2 ** Math.ceil(Math.log2(n * 2 + 1)), slots = new Int32Array(size).fill(-1), pick = new Uint32Array(n), index = new Uint32Array(n);
  let found = 0;
  const same = (a: number, b: number): boolean => {
    for (let q = 0; q < lists.length; q++) {
      const l = lists[q]!;
      if (l[a * 3] !== l[b * 3] || l[a * 3 + 1] !== l[b * 3 + 1] || l[a * 3 + 2] !== l[b * 3 + 2]) return false;
    }
    return true;
  };
  for (let i = 0; i < n; i++) {
    let h = 7;
    for (let q = 0; q < lists.length; q++) for (let k = 0, l = lists[q]!; k < 3; k++) h = Math.imul(h ^ (l[i * 3 + k]! * 65521), 0x9e3779b1);
    let s = (h ^ (h >>> 15)) & (size - 1);
    while (slots[s]! >= 0 && !same(pick[slots[s]!]!, i)) s = (s + 1) & (size - 1);
    if (slots[s]! < 0) {
      pick[found] = i;
      slots[s] = found++;
    }
    index[i] = slots[s]!;
  }
  const made = { pick: pick.slice(0, found), index };
  corners.set(shape, made);
  return made;
}

/** Breite Felder für wenige Ecken zu nehmen, kostete über alle Kacheln das Zehnfache. */
export type Ecken = Uint8Array | Uint16Array | Uint32Array;
const listen = new WeakMap<THREE.BufferGeometry, Ecken>(), gleiche = new Map<number, WeakRef<Ecken>[]>();
/** `cornersOf(shape).index`, so schmal wie möglich. Formen mit derselben Liste teilen sie sich: Jeder Quader hat dieselbe, gleich wie groß. Wer sie behält, hält damit nicht die Form. */
export function eckenListe(shape: THREE.BufferGeometry): Ecken {
  const old = listen.get(shape);
  if (old) return old;
  const { pick, index } = cornersOf(shape);
  let h = index.length;
  for (let i = 0; i < index.length; i++) h = Math.imul(h ^ index[i]!, 0x01000193);
  const da = (gleiche.get(h) ?? []).filter((r) => r.deref());
  let l = da.map((r) => r.deref()!).find((q) => q.length === index.length && q.every((v, i) => v === index[i]));
  if (!l) {
    l = new (pick.length <= 256 ? Uint8Array : pick.length <= 65536 ? Uint16Array : Uint32Array)(index);
    da.push(new WeakRef(l));
  }
  gleiche.set(h, da);
  listen.set(shape, l);
  return l;
}

/**
 * Verschmilzt Teile zu einem Netz, auf Wunsch in Häppchen. `indexed`: Gleiche Ecken einer Form stehen nur einmal im Netz,
 * ein Index setzt daraus dieselben Dreiecke in derselben Reihenfolge zusammen. Die Grafikkarte rechnet jede Ecke seltener. `aMat` = (Schnee bleibt liegen, Leuchten, Stromviertel, Werkstoff).
 * `packed` braucht 24 statt 52 Byte je Ecke und verlangt ein Material mit `packed: true`.
 */
export class Baker {
  private parts: readonly Part[];
  private packed: boolean;
  private index: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> | null;
  private pos: Float32Array<ArrayBuffer>;
  private nor: Float32Array<ArrayBuffer> | Int8Array<ArrayBuffer>;
  private col: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>;
  private mat: Float32Array<ArrayBuffer> | Int8Array<ArrayBuffer>;
  /** Wo im Netz die Ecken jedes Teils beginnen */
  readonly erste: Uint32Array;
  private next = 0;
  private i = 0;
  private o = 0;
  constructor(parts: readonly Part[], packed = false, indexed = packed) {
    let n = 0, m = 0;
    for (const p of parts) {
      const all = p.shape.getAttribute('position').count;
      n += indexed ? cornersOf(p.shape).pick.length : all;
      m += all;
    }
    this.index = indexed ? new (n < 65536 ? Uint16Array : Uint32Array)(m) : null;
    this.erste = new Uint32Array(parts.length);
    this.parts = parts;
    this.packed = packed;
    this.pos = new Float32Array(n * 3);
    this.nor = packed ? new Int8Array(n * 4) : new Float32Array(n * 3);
    this.col = packed ? new Uint8Array(n * 4).fill(255) : new Float32Array(n * 3);
    this.mat = packed ? new Int8Array(n * 4) : new Float32Array(n * 4);
  }
  /** Rund `vertices` Ecken weiterrechnen; true, wenn alles fertig ist */
  step(vertices = Infinity): boolean {
    const { packed, pos, nor, col, mat } = this, ns = packed ? 4 : 3, nk = packed ? 127 : 1, cs = ns, end = this.o + vertices;
    const tone = packed ? (v: number) => 255 * Math.sqrt(Math.min(1, v)) + 0.5 : (v: number) => v;
    let o = this.o;
    while (this.next < this.parts.length && o < end) {
      this.erste[this.next] = o;
      const part = this.parts[this.next++]!;
      const a = part.shape.getAttribute('position').array, b = part.shape.getAttribute('normal').array, c = part.shape.getAttribute('color')?.array;
      const e = part.at.elements, t = N3.getNormalMatrix(part.at).elements, only = this.index && cornersOf(part.shape), count = only ? only.pick.length : a.length / 3;
      if (only) for (let k = 0; k < only.index.length; k++) this.index![this.i++] = o + only.index[k]!;
      const cr = tone(part.r), cg = tone(part.g), cb = tone(part.b), snow = packed ? part.snow * 100 : part.snow, glow = packed ? Math.max(-127, Math.min(127, Math.round(part.glow * 32))) : part.glow;
      for (let j = 0; j < count; j++, o++) {
        const i = only ? only.pick[j]! : j, x = a[i * 3]!, y = a[i * 3 + 1]!, z = a[i * 3 + 2]!, u = b[i * 3]!, v = b[i * 3 + 1]!, w = b[i * 3 + 2]!;
        pos[o * 3] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!;
        pos[o * 3 + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
        pos[o * 3 + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
        const nx = t[0]! * u + t[3]! * v + t[6]! * w, ny = t[1]! * u + t[4]! * v + t[7]! * w, nz = t[2]! * u + t[5]! * v + t[8]! * w, len = Math.sqrt(nx * nx + ny * ny + nz * nz), l = nk / (len || 1);
        // Flächen ohne Ausdehnung haben keine Normale. Bleibt sie null, teilt der Shader durch null, und der Punkt blitzt über das Glühen auf.
        nor[o * ns] = nx * l;
        nor[o * ns + 1] = len ? ny * l : nk;
        nor[o * ns + 2] = nz * l;
        col[o * cs] = c ? tone(part.r * c[i * 3]!) : cr;
        col[o * cs + 1] = c ? tone(part.g * c[i * 3 + 1]!) : cg;
        col[o * cs + 2] = c ? tone(part.b * c[i * 3 + 2]!) : cb;
        mat[o * 4] = snow;
        mat[o * 4 + 1] = glow;
        mat[o * 4 + 2] = part.q;
        mat[o * 4 + 3] = part.stuff;
      }
    }
    this.o = o;
    return this.next === this.parts.length;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), s = this.packed ? 4 : 3;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, s, this.packed));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, s, this.packed));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.mat, 4));
    if (this.index) g.setIndex(new THREE.BufferAttribute(this.index, 1));
    return g;
  }
}
export function bake(parts: readonly Part[], packed = false, indexed = packed): THREE.BufferGeometry {
  const b = new Baker(parts, packed, indexed);
  b.step();
  return b.geometry();
}

/** Sammelt einfache Körper; `build` macht daraus ein Netz mit Eckfarben, `Tiles` viele sortierte. */
export class Geo {
  readonly parts: Part[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  snow = 1;
  /** Grundleuchten für alles, was kein eigenes angibt */
  glow = 0;
  q = 5;
  stuff: Stuff = 'lack';
  private bund: Bund | undefined;

  /**
   * Was `fn` baut, bleibt oder fehlt gemeinsam und wirft seinen Schatten als Ganzes, so weit weg wie ein Körper von dieser `weite`.
   * Für Gitterwerk: Jeder Stab ist zu dünn für einen Schatten, alle zusammen werfen einen breiten. `bund`: gehört zu einem, den es schon gibt.
   */
  alsGanzes(weite: number, fn: () => void, bund: Bund = { weite }): void {
    const vorher = this.bund;
    this.bund = bund;
    fn();
    this.bund = vorher;
  }
  get empty(): boolean {
    return this.parts.length === 0;
  }
  at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(scale, scale, scale));
    this.stack.push(new THREE.Matrix4().multiplyMatrices(this.stack[this.stack.length - 1]!, m));
    fn();
    this.stack.pop();
  }
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o: Opt = {}): this {
    // Eine leere Form, etwa die Innenwand eines Rings mit Radius 0, ergäbe allein in einem Netz einen Zeichenaufruf ohne Puffer („Insufficient buffer size“).
    if (!g.getAttribute('position').count) return this;
    const m = new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), S.set(sx * (o.sx ?? 1), sy * (o.sy ?? 1), sz * (o.sz ?? 1)));
    m.premultiply(this.stack[this.stack.length - 1]!);
    C.set(color);
    this.parts.push({ shape: g, at: m, r: C.r, g: C.g, b: C.b, snow: o.snow ?? this.snow, glow: o.glow ?? this.glow, q: o.q ?? this.q, stuff: code(o.stuff ?? this.stuff, m), size: sizeOf(g, m), ...(this.bund && { bund: this.bund }) });
    return this;
  }
  /** Quader; y ist die Unterkante. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    return this.add(unit('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, color, o);
  }
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, color: number, o?: Opt, seg = 10): this {
    const k = (rb ? rt / rb : 9).toFixed(3);
    return this.add(unit(`cyl${k}/${seg}`, () => new THREE.CylinderGeometry(rb ? rt / rb : 1, rb ? 1 : 0, 1, seg)), x, y + h / 2, z, rb || rt, h, rb || rt, color, o);
  }
  cone(r: number, h: number, x: number, y: number, z: number, color: number, o?: Opt, seg = 10): this {
    // Negative Höhe heißt: hängt von y herab. Gespiegelt lägen die Flächen innen, deshalb steht der Kegel dann wirklich auf der Spitze.
    return h < 0 ? this.cyl(r, 0, -h, x, y + h, z, color, o, seg) : this.cyl(0, r, h, x, y, z, color, o, seg);
  }
  ball(r: number, x: number, y: number, z: number, color: number, o?: Opt, detail = 10): this {
    return this.add(unit('ball' + detail, () => new THREE.SphereGeometry(1, detail, Math.max(5, Math.round(detail * 0.7)))), x, y, z, r, r, r, color, o);
  }
  torus(r: number, tube: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    return this.add(unit('tor' + (tube / r).toFixed(2), () => new THREE.TorusGeometry(1, tube / r, 6, 18)), x, y, z, r, r, r, color, o);
  }
  /** Satteldach; First entlang x. y ist die Traufe. */
  roof(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    const g = unit('roof', () => {
      const v = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [-0.5, 1, 0], [0.5, 1, 0]];
      const t = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5], [0, 1, 2], [0, 2, 3]];
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(t.flat().flatMap((i) => v[i]!), 3));
      b.computeVertexNormals();
      return b;
    });
    return this.add(g, x, y, z, w, h, d, color, o);
  }
  /** Balken zwischen zwei Punkten */
  beam(a: readonly number[], b: readonly number[], r: number, color: number, o: Opt = {}): this {
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
    return this.add(unit('beam', () => new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2)), (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
  }
  build(): THREE.BufferGeometry {
    return bake(this.parts);
  }
  /** Netz, dessen Ecken niemand mehr liest oder ändert: schmal, und nach dem Hochladen ohne Kopie. Was mit den Ecken weiterrechnet, nimmt `build`. */
  form(): THREE.BufferGeometry {
    return ablegen(packen(this.build()));
  }
  mesh(material: THREE.Material, cast = true, receive = true): THREE.Mesh {
    const m = new THREE.Mesh(this.form(), material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}
/**
 * Festes für `Tiles`. Mit `eigen` steht alles darin nicht im Werkstoff der Kacheln, sondern in diesem, und wird unter `name` eine Kachel für sich. `schatten`: Wirft es welchen und bekommt es welchen?
 * Steht nicht an `Geo`, denn außer `Tiles` beachtet es niemand: Nahdetails und Bewegtes haben ihren festen Werkstoff.
 */
export type Festes = Geo & { eigen?: { readonly name: string; readonly material: THREE.Material; readonly schatten: boolean } };
/** Nimmt alles hin und behält nichts: für Zeichnungen, von denen gerade nur ein Teil gebraucht wird. */
export class Leer extends Geo {
  override at(_x: number, _y: number, _z: number, _ry: number, fn: () => void): void {
    fn();
  }
  override add(): this {
    return this;
  }
}
