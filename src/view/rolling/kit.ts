import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { beimWechsel, t } from '../../sprache/index.ts';
import { sammelnetz } from '../fein.ts';
import { Geo, type Opt } from '../geo.ts';
import { ablegenAlle, dazu, färbe, packen } from '../kopie.ts';
import { paint } from '../material.ts';

/*
 * Bausteine für alles, was fährt. Fahrzeuge stehen in ihrem Ursprung: Mitte des Wagens, Boden bei y = 0, Bug nach +z, rechts ist −x.
 */
export type Draw = (g: Geo) => void;
/** Schienenoberkante und halbe Spurweite */
export const RAIL = 0.27;
export const GAUGE = 0.55;
export const WHEEL = 0.25;

/* ------------------------------------------------------------- Material */

/** Eigenes Licht: bei Tag ein Schimmer, nachts voll. Hängt nicht am Stadtnetz. */
export const lit = (k: number, o: Opt = {}): Opt => ({ ...o, snow: k });
/** Glanz: 0 matt, 0.35 Lack, 1 blankes Metall */
export const shiny = (k: number, o: Opt = {}): Opt => ({ ...o, q: k });
/** Brennt Tag und Nacht gleich hell */
export const bulb = (k: number, o: Opt = {}): Opt => ({ ...o, glow: -k });

/**
 * Lack und Metall für Fahrzeuge. Schnee legt der Fuhrpark als eigene Haube auf, deshalb trägt aMat hier anderes:
 * x = eigenes Licht (siehe `lit`), y = Leuchten, z = Glanz (siehe `shiny`).
 */
export const matRolling = paint({
  snow: false, roughness: 0.55,
  frag: /* glsl */ `
    totalEmissiveRadiance += diffuseColor.rgb * vAux.x * mix(0.34, 1.0, uNight);
    if (vAux.z > 0.02) {
      // Spiegelt ein gedachtes Zimmer: hell oben, dunkler Tisch unten, ein Fensterstreifen
      vec3 e = normalize(vWp - cameraPosition), r = reflect(e, wn);
      float f = pow(1.0 - max(dot(-e, wn), 0.0), 3.0), sky = smoothstep(-0.05, 0.75, r.y) * 0.5 + smoothstep(0.32, 0.42, r.y) * (1.0 - smoothstep(0.55, 0.66, r.y)) * 0.8;
      vec3 tone = mix(vec3(1.0), diffuseColor.rgb * 1.7, smoothstep(0.5, 0.9, vAux.z));
      totalEmissiveRadiance += tone * sky * vAux.z * mix(0.10 + f * 0.5, 0.5, smoothstep(0.5, 0.9, vAux.z)) * (0.09 + 0.75 * uDay);
    }`,
});

/* --------------------------------------------------------------- Sammler */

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

const thin = (axis: 'x' | 'y' | 'z'): THREE.BufferGeometry => once(`blech${axis}`, () => {
  const a = new THREE.PlaneGeometry(1, 1).translate(0, 0, 0.5).toNonIndexed(), b = a.clone().rotateY(Math.PI), q = mergeGeometries([a, b])!;
  return axis === 'x' ? q.rotateY(Math.PI / 2) : axis === 'y' ? q.rotateX(-Math.PI / 2) : q;
});
/**
 * Geo, das an unsichtbaren Stellen spart: Von Blechen und Leisten unter 2 cm bleiben nur die beiden Schauseiten.
 * `rough` baut dieselbe Zeichnung gröber, für die mittlere Entfernung: weniger Ecken, keine Fasen, keine Drähte.
 */
class Sheet extends Geo {
  readonly rough: boolean;
  constructor(rough: boolean) {
    super();
    this.rough = rough;
    this.snow = this.q = 0;
  }
  override box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): this {
    const m = Math.min(w, h, d);
    if (m > 0.02) return super.box(w, h, d, x, y, z, color, o);
    return this.add(thin(m === w ? 'x' : m === h ? 'y' : 'z'), x, y + h / 2, z, w, h, d, color, o);
  }
  override cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, color: number, o?: Opt, seg = 10): this {
    return super.cyl(rt, rb, h, x, y, z, color, o, this.rough ? coarse(seg, Math.max(rt, rb)) : seg);
  }
  override ball(r: number, x: number, y: number, z: number, color: number, o?: Opt, detail = 10): this {
    return super.ball(r, x, y, z, color, o, this.rough ? Math.min(detail, 6) : detail);
  }
}
/** Große Räder und Kessel bleiben rund, sonst sieht man die Stufe. */
const coarse = (seg: number, r: number): number => Math.min(seg, r > 0.4 ? 14 : r > 0.22 ? 10 : Math.max(5, Math.round(seg * 0.6)));
const isRough = (g: Geo): boolean => g instanceof Sheet && g.rough;

/** Legt Ecken zusammen, die auf ein Zehntausendstel in allem gleich sind. Wie `mergeVertices` von three, das aber jede Zahl einzeln über Umwege liest: Beim Aufbau war das ein Drittel der Zeit für die Fahrzeuge. */
function verschweißt(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const felder = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = felder[0]![1].count, breit = felder.reduce((s, [, a]) => s + a.itemSize, 0), rund = new Int32Array(n * breit);
  let ab = 0;
  for (const [, { array, itemSize }] of felder) {
    for (let i = 0; i < n; i++) for (let k = 0; k < itemSize; k++) rund[i * breit + ab + k] = Math.trunc(array[i * itemSize + k]! * 1e4 + 0.5);
    ab += itemSize;
  }
  const size = 2 ** Math.ceil(Math.log2(n * 2 + 1)), slots = new Int32Array(size).fill(-1), erste = new Uint32Array(n), index = new Uint32Array(n);
  let zahl = 0;
  const gleich = (a: number, b: number): boolean => {
    for (let k = 0; k < breit; k++) if (rund[a * breit + k] !== rund[b * breit + k]) return false;
    return true;
  };
  for (let i = 0; i < n; i++) {
    let h = 7;
    for (let k = 0; k < breit; k++) h = Math.imul(h ^ rund[i * breit + k]!, 0x9e3779b1);
    let s = (h ^ (h >>> 15)) & (size - 1);
    while (slots[s]! >= 0 && !gleich(erste[slots[s]!]!, i)) s = (s + 1) & (size - 1);
    if (slots[s]! < 0) {
      erste[zahl] = i;
      slots[s] = zahl++;
    }
    index[i] = slots[s]!;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, { array, itemSize }] of felder) {
    const a = new Float32Array(zahl * itemSize);
    for (let i = 0; i < zahl; i++) for (let k = 0; k < itemSize; k++) a[i * itemSize + k] = array[erste[i]! * itemSize + k]!;
    out.setAttribute(name, new THREE.BufferAttribute(a, itemSize));
  }
  return out.setIndex(new THREE.BufferAttribute(index, 1));
}

/* --------------------------------------------------------------- Fuhrpark */

/** Alle Teile aller Fahrzeuge in einem einzigen Netz, jedes fein und grob. Jedes Bild stellt sie mit `put` neu auf. */
export class Depot {
  /** Wird bei einem Sprachwechsel ersetzt, denn die Aufschriften sind gebaut. Nicht festhalten. */
  mesh: THREE.BatchedMesh;
  /** Dreiecke je Teil: fein, grob */
  readonly triangles = new Map<string, readonly [number, number]>();
  /** Dreiecke, die im laufenden Bild aufgestellt wurden */
  drawn = 0;
  private readonly ids = new Map<string, readonly [number, number]>();
  private readonly white = new THREE.Color(1, 1, 1);
  private n = 0;
  private shown = 0;

  constructor(parts: Readonly<Record<string, Draw>>, max: number) {
    this.mesh = this.build(parts, max);
    beimWechsel(() => {
      const old = this.mesh, { parent } = old;
      this.mesh = this.build(parts, max);
      this.shown = 0;
      parent?.add(this.mesh);
      old.removeFromParent();
      old.dispose();
    });
  }
  private build(parts: Readonly<Record<string, Draw>>, max: number): THREE.BatchedMesh {
    const cast = (fn: Draw, rough: boolean): THREE.BufferGeometry => {
      const g = new Sheet(rough);
      fn(g);
      return packen(verschweißt(g.build()));
    };
    const size = (b: THREE.BufferGeometry) => b.index!.count / 3;
    const geos = Object.entries(parts).map(([k, fn]) => {
      const fine = cast(fn, false), rough = k.startsWith('fern/') ? fine : cast(fn, true);
      this.triangles.set(k, [size(fine), size(rough)]);
      return [k, fine, size(rough) < size(fine) ? rough : fine] as const;
    });
    const all = [...new Set(geos.flatMap(([, a, b]) => [a, b]))];
    const mesh = new THREE.BatchedMesh(max, all.reduce((n, b) => n + b.getAttribute('position').count, 0), all.reduce((n, b) => n + b.index!.count, 0), matRolling);
    const at = new Map(all.map((b) => [b, dazu(mesh, b)]));
    ablegenAlle(mesh, all.length);
    for (const [k, a, b] of geos) this.ids.set(k, [at.get(a)!, at.get(b)!]);
    for (let i = 0; i < max; i++) {
      mesh.addInstance(0);
      mesh.setVisibleAt(i, false);
      mesh.setColorAt(i, this.white);
    }
    sammelnetz(mesh);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  begin(): void {
    this.n = this.drawn = 0;
  }
  put(name: string, m: THREE.Matrix4, level: 0 | 1, color: THREE.Color = this.white): void {
    const id = this.ids.get(name);
    if (id === undefined) throw new Error(`Teil fehlt: ${name}`);
    const i = this.n;
    if (i >= this.mesh.maxInstanceCount) return;
    this.n++;
    this.drawn += this.triangles.get(name)![level];
    this.mesh.setGeometryIdAt(i, id[level]);
    this.mesh.setMatrixAt(i, m);
    färbe(this.mesh, i, color);
    if (i >= this.shown) this.mesh.setVisibleAt(i, true);
  }
  end(): void {
    for (let i = this.n; i < this.shown; i++) this.mesh.setVisibleAt(i, false);
    this.shown = this.n;
  }
}

const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
export function mat(out: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return out.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
}

/* ----------------------------------------------------------------- Körper */

/** Quader mit gefasten Kanten: Die Flächen bleiben eben, nur die Fasen schattieren weich. 44 Dreiecke. y ist die Unterkante. */
export function soft(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Opt = {}, r = 0.05): void {
  if (isRough(g)) return void g.box(w, h, d, x, y, z, color, o);
  const b = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  g.add(once(`soft${w}/${h}/${d}/${b}`, () => {
    const half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [];
    // Eckpunkt der Fläche `a` in Richtung der Vorzeichen s: außen auf Achse a, um die Fase eingerückt auf den anderen
    const point = (a: number, s: readonly number[]) => half.map((e, i) => s[i]! * (i === a ? e : e - b));
    const face = (list: readonly (readonly [number, readonly number[]])[]) => {
      const p = list.map(([a, s]) => point(a, s)), n = list.map(([a, s]) => [0, 1, 2].map((i) => (i === a ? s[i]! : 0)));
      const u = p[1]!.map((v, i) => v - p[0]![i]!), v = p[2]!.map((q, i) => q - p[0]![i]!), c = p[0]!.map((_, i) => p.reduce((k, q) => k + q[i]!, 0));
      const out = (u[1]! * v[2]! - u[2]! * v[1]!) * c[0]! + (u[2]! * v[0]! - u[0]! * v[2]!) * c[1]! + (u[0]! * v[1]! - u[1]! * v[0]!) * c[2]! > 0;
      for (let i = 1; i + 1 < p.length; i++) for (const k of out ? [0, i, i + 1] : [0, i + 1, i]) {
        pos.push(...p[k]!);
        nor.push(...n[k]!);
      }
    };
    const sg = (i: number, si: number, j: number, sj: number, k: number, sk: number) => { const q = [0, 0, 0]; q[i] = si; q[j] = sj; q[k] = sk; return q; };
    for (let a = 0; a < 3; a++) {
      const i = (a + 1) % 3, j = (a + 2) % 3;
      for (const s of [-1, 1]) {
        face(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([p, q]) => [a, sg(a, s, i, p, j, q)] as const));
        // Fase zwischen den Achsen a und i, entlang j
        for (const t of [-1, 1]) face([[a, sg(a, s, i, t, j, -1)], [a, sg(a, s, i, t, j, 1)], [i, sg(a, s, i, t, j, 1)], [i, sg(a, s, i, t, j, -1)]]);
      }
    }
    for (const x1 of [-1, 1]) for (const y1 of [-1, 1]) for (const z1 of [-1, 1]) face([0, 1, 2].map((a) => [a, [x1, y1, z1]] as const));
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return q;
  }), x, y + h / 2, z, 1, 1, 1, color, o);
}
/** Stange zwischen zwei Punkten. Dünne sind vierkantig und an den Enden offen, das sieht dort niemand. */
export function rod(g: Geo, a: readonly number[], b: readonly number[], r: number, color: number, o: Opt = {}): void {
  if (r < 0.015 && isRough(g)) return;
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz), n = r < 0.03 ? 4 : 6;
  g.add(once(`stab${n}`, () => new THREE.CylinderGeometry(1, 1, 1, n, 1, n === 4).rotateX(Math.PI / 2)), (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
/** Schmaler Ring in der Bildebene */
export function rim(g: Geo, r: number, tube: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
  if (isRough(g) && r < 0.08) return;
  const n = r < 0.13 || isRough(g) ? 8 : 12, k = tube / r > 0.2 ? 5 : 3;
  g.add(once(`ring${(tube / r).toFixed(2)}/${n}`, () => new THREE.TorusGeometry(1, tube / r, k, n)), x, y, z, r, r, r, color, o);
}
/** Kleine Kugel: Lämpchen, Knauf, Beere */
export function pearl(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
  const small = r < 0.045 || isRough(g);
  g.add(once(small ? 'perle8' : 'perle20', () => {
    const b = small ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0);
    b.setAttribute('normal', b.getAttribute('position').clone());
    return b;
  }), x, y, z, r, r, r, color, o);
}
/** Drehteil: Punkte (Radius, Höhe) um die y-Achse */
export function lathe(g: Geo, pts: readonly (readonly [number, number])[], x: number, y: number, z: number, color: number, o: Opt = {}, segments = 14, crease = 0.6): void {
  const seg = isRough(g) ? coarse(segments, Math.max(...pts.map((p) => p[0]))) : segments;
  g.add(once(`lathe${seg}/${pts.join()}`, () => {
    // Nur ein aufwärts laufender Umriss ergibt Flächen, die nach außen zeigen.
    const up = pts.reduce((a, [r, h], i) => { const q = pts[(i + 1) % pts.length]!; return a + r * q[1] - q[0] * h; }, 0) >= 0;
    return toCreasedNormals(new THREE.LatheGeometry((up ? pts : pts.toReversed()).map(([r, h]) => new THREE.Vector2(Math.max(r, 1e-4), h)), seg), crease);
  }), x, y, z, 1, 1, 1, color, o);
}
/** Seitenriss (z, y) quer durchgezogen, Kanten gebrochen; Mitte bei x = 0. */
export function profile(g: Geo, pts: readonly (readonly [number, number])[], w: number, color: number, o: Opt = {}, bevel = 0.05, x = 0): void {
  g.add(once(`prof${w}/${bevel}/${pts.join()}`, () => {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const b = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1 });
    return toCreasedNormals(b.translate(0, 0, bevel - w / 2).rotateY(-Math.PI / 2), 0.7);
  }), x, 0, 0, 1, 1, 1, color, o);
}
const outline = (w: number, l: number, rf: number, rb: number): THREE.Vector2[] => {
  const p: THREE.Vector2[] = [];
  for (const [sx, sz, r, a] of [[1, 1, rf, 0], [-1, 1, rf, 1], [-1, -1, rb, 2], [1, -1, rb, 3]] as const)
    for (let i = 0, n = r > 0.12 ? 5 : 1; i <= n; i++) {
      const t = ((a + i / n) * Math.PI) / 2;
      p.push(new THREE.Vector2(sx * (w / 2 - r) + Math.cos(t) * r, sz * (l / 2 - r) + Math.sin(t) * r));
    }
  return p;
};
/** Umlaufende Wand oder (t = 0) massive Platte mit verrundeten Ecken: `rf` vorn, `rb` hinten. y ist die Unterkante. */
export function plan(g: Geo, w: number, l: number, h: number, y: number, color: number, o: Opt = {}, rf = 0.06, rb = rf, t = 0.05, bevel = 0, z = 0): void {
  g.add(once(`plan${w}/${l}/${h}/${rf}/${rb}/${t}/${bevel}`, () => {
    const s = new THREE.Shape(outline(w, l, rf, rb));
    if (t) s.holes.push(new THREE.Path(outline(w - t * 2, l - t * 2, Math.max(0.01, rf - t), Math.max(0.01, rb - t))));
    const b = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 });
    // Die Ebene liegt auf (x, z), gezogen wird nach oben: Spiegeln an der Diagonale kehrt den Umlaufsinn um.
    b.translate(0, 0, bevel);
    const p = b.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getZ(i), p.getY(i));
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i), yy = p.getY(i), zz = p.getZ(i);
      p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
      p.setXYZ(i + 1, x, yy, zz);
    }
    return toCreasedNormals(b, 0.75);
  }), 0, y, z, 1, 1, 1, color, o);
}
/** Gewölbtes Dach: Breite, Stich, Länge und Dicke am Rand */
export function vault(g: Geo, w: number, rise: number, l: number, edge: number, y: number, z: number, color: number, o: Opt = {}): void {
  const n = 8, pts: [number, number][] = [[w / 2, 0]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    pts.push([(Math.cos(a) * w) / 2, edge + Math.sin(a) ** 0.8 * rise]);
  }
  pts.push([-w / 2, 0]);
  g.add(once(`vault${w}/${rise}/${l}/${edge}`, () => toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2), 0.7)), 0, y, z, 1, 1, 1, color, o);
}
export type Section = { readonly z: number; readonly w: number; readonly y0: number; readonly y1: number; /** Rundung der Schultern 0…1 */ readonly r: number };
/** Körper aus Querschnitten von vorn nach hinten, oben gerundet, unten offen; die Enden sind geschlossen. */
export function loft(g: Geo, secs: readonly Section[], color: number, o: Opt = {}): void {
  g.add(once('loft' + JSON.stringify(secs), () => {
    const n = 5, ring = secs.map((s) => {
      const r = Math.min(s.w / 2, s.y1 - s.y0) * s.r, out: number[][] = [[s.w / 2, s.y0, s.z]];
      for (const k of [1, -1])
        for (let i = 0; i <= n; i++) {
          const a = ((k > 0 ? i : n - i) / n) * (Math.PI / 2);
          out.push([k * (s.w / 2 - r + Math.cos(a) * r), s.y1 - r + Math.sin(a) * r, s.z]);
        }
      out.push([-s.w / 2, s.y0, s.z]);
      return out;
    });
    const pos: number[] = [];
    for (let i = 0; i + 1 < ring.length; i++)
      for (let k = 0; k + 1 < ring[i]!.length; k++) {
        const a = ring[i]![k]!, b = ring[i]![k + 1]!, c = ring[i + 1]![k + 1]!, d = ring[i + 1]![k]!;
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    for (const [e, flip] of [[ring[0]!, true], [ring[ring.length - 1]!, false]] as const)
      for (let k = 1; k + 1 < e.length; k++) pos.push(...e[0]!, ...(flip ? e[k + 1]! : e[k]!), ...(flip ? e[k]! : e[k + 1]!));
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // Von vorn nach hinten laufend zeigen die Flächen nach innen, daher umdrehen
    const p = b.getAttribute('position');
    const v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i);
      q.fromBufferAttribute(p, i + 1);
      p.setXYZ(i, q.x, q.y, q.z);
      p.setXYZ(i + 1, v.x, v.y, v.z);
    }
    return toCreasedNormals(b, 0.8);
  }), 0, 0, 0, 1, 1, 1, color, o);
}

/* ---------------------------------------------------------------- Schrift */

/** Fünf Spalten je Zeichen, unterstes Bit oben */
const FONT: Readonly<Record<string, readonly number[]>> = Object.fromEntries(
  `A7E1111117E B7F49494936 C3E41414122 D7F4141221C E7F49494941 F7F09090901 G3E4149497A H7F0808087F I00417F4100 K7F08142241 L7F40404040 M7F020C027F N7F0408107F O3E4141413E P7F09090906 R7F09192946 S4649494931 T01017F0101 U3F4040403F V1F2040201F W3F4038403F X6314081463 Y0304780403 Z6151494543 Ä7D1212127D Ü3D4040403D Ö3D4242423D 03E5149453E 100427F4000 24261514946 32141454B31 41814127F10 52745454539 63C4A494930 70171090503 83649494936 9064949291E -0808080808 .0060600000`
    .split(' ').map((s) => [s[0]!, [0, 1, 2, 3, 4].map((i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16))]),
);
const drawn = new Map<string, readonly (readonly [col: number, row: number, cols: number, rows: number])[]>();
/** Zeichen in möglichst lange waagerechte und senkrechte Striche zerlegt */
function strokes(c: string): readonly (readonly [number, number, number, number])[] {
  let out = drawn.get(c);
  if (out) return out;
  const f = FONT[c];
  if (!f && c !== ' ') throw new Error(`Der Fahrzeugschrift fehlt „${c}“`);
  const on = (k: number, a: number) => a < 7 && ((f?.[k] ?? 0) & (1 << a)) !== 0, done = new Set<number>(), list: [number, number, number, number][] = [];
  const run = (k: number, a: number, dk: number, da: number) => {
    let n = 0;
    while (on(k + dk * n, a + da * n)) n++;
    return n;
  };
  for (const turn of [1, 0])
    for (let k = 0; k < 5; k++)
      for (let a = 0; a < 7; a++) {
        if (!on(k, a) || done.has(k * 8 + a) || on(turn ? k : k - 1, turn ? a - 1 : a)) continue;
        const n = run(k, a, turn ? 0 : 1, turn ? 1 : 0);
        if (n < 2) continue;
        list.push(turn ? [k, a, 1, n] : [k, a, n, 1]);
        for (let i = 0; i < n; i++) done.add(turn ? k * 8 + a + i : (k + i) * 8 + a);
      }
  for (let k = 0; k < 5; k++) for (let a = 0; a < 7; a++) if (on(k, a) && !done.has(k * 8 + a)) list.push([k, a, 1, 1]);
  drawn.set(c, (out = list));
  return out;
}
/** Erhabene Buchstaben, `h` hoch, mittig um (x, y); ry = ±90° für die Wagenseiten. */
export function text(g: Geo, deutsch: string, x: number, y: number, z: number, h: number, ry: number, color: number, o: Opt = {}, space = 1): void {
  letters(g, t(deutsch), x, y, z, h, ry, color, o, space);
}
/** Wie `text`, für schon übersetzte Wörter; `width` staucht, was breiter würde. */
export function letters(g: Geo, s: string, x: number, y: number, z: number, high: number, ry: number, color: number, o: Opt = {}, space = 1, width = Infinity): void {
  const h = Math.min(high, (width * 7) / Math.max(1, s.length * (5 + space) - space)), u = h / 7, adv = u * (5 + space), w = s.length * adv - u * space, face = once('blatt', () => new THREE.PlaneGeometry(1, 1));
  g.at(x, y, z, ry, () => {
    [...s].forEach((c, i) => {
      for (const [k, a, n, m] of strokes(c)) g.add(face, -w / 2 + i * adv + (k + n / 2) * u, h / 2 - (a + m / 2) * u, 0, n * u, m * u, 1, color, o);
    });
  });
}

/* -------------------------------------------------------------- Mitfahrer */

const SKIN = 0xe9b48e;
/** Kopf mit Kopfbedeckung; y ist das Kinn. */
export function head(g: Geo, x: number, y: number, z: number, hat: number, style: 'mütze' | 'schirm' | 'haar' | 'hut' = 'mütze', ry = 0): void {
  g.at(x, y, z, ry, () => {
    g.ball(0.16, 0, 0.15, 0, SKIN, {}, 7);
    pearl(g, 0.034, 0, 0.105, 0.16, 0xd99474);
    for (const s of [-1, 1]) g.box(0.03, 0.045, 0.02, s * 0.062, 0.13, 0.145, 0x221812);
    if (style === 'mütze') {
      g.ball(0.178, 0, 0.235, -0.03, hat, { sy: 0.8 }, 7);
      g.cyl(0.178, 0.178, 0.055, 0, 0.2, -0.025, 0xf4efe6, {}, 7);
      pearl(g, 0.044, 0, 0.405, -0.03, 0xfafafa);
    } else if (style === 'schirm') {
      g.cyl(0.19, 0.17, 0.1, 0, 0.22, -0.01, hat, {}, 10);
      g.box(0.24, 0.025, 0.13, 0, 0.22, 0.17, 0x17181b, { rx: 0.25 });
    } else if (style === 'hut') {
      g.cyl(0.25, 0.25, 0.025, 0, 0.22, 0, hat, {}, 10);
      g.cyl(0.14, 0.17, 0.14, 0, 0.24, 0, hat, {}, 10);
    } else {
      g.ball(0.175, 0, 0.18, -0.03, hat, { sz: 0.95 }, 8);
      g.ball(0.08, 0, 0.35, -0.06, hat, {}, 6);
    }
  });
}
/** Dieselbe Figur für die Ferne: Mantel, Kopf, Mütze, Augen. */
function doll(g: Geo, x: number, y: number, z: number, coat: number, hat: number, style: Parameters<typeof head>[5], ry: number): void {
  const blob = (r: number, cy: number, cz: number, sy: number, c: number) => g.add(once('kopf20', () => new THREE.IcosahedronGeometry(1, 0)), 0, cy, cz, r, r * sy, r, c);
  g.at(x, y, z, ry, () => {
    g.add(once('mantel5', () => new THREE.CylinderGeometry(0.62, 1, 1, 6, 1, true)), 0, 0.24, 0.02, 0.21, 0.48, 0.21, coat);
    blob(0.165, 0.6, 0, 1, SKIN);
    blob(style === 'hut' ? 0.22 : 0.185, style === 'haar' ? 0.65 : 0.69, -0.03, style === 'hut' ? 0.5 : 0.75, hat);
    for (const s of [-1, 1]) g.box(0.03, 0.05, 0.015, s * 0.062, 0.575, 0.15, 0x221812);
  });
}
/** Sitzende Figur bis zur Hüfte; y ist die Sitzfläche. */
export function sitter(g: Geo, x: number, y: number, z: number, coat: number, hat: number, style: Parameters<typeof head>[5] = 'mütze', ry = 0): void {
  if (isRough(g)) return doll(g, x, y, z, coat, hat, style, ry);
  g.at(x, y, z, ry, () => {
    g.cyl(0.13, 0.2, 0.42, 0, 0, 0, coat, {}, 7);
    g.ball(0.135, 0, 0.42, 0, coat, { sy: 0.6 }, 5);
    for (const s of [-1, 1]) rod(g, [s * 0.16, 0.38, 0], [s * 0.15, 0.17, 0.2], 0.05, coat);
    head(g, 0, 0.45, 0, hat, style);
  });
}
/** Stehende Figur; y ist die Sohle. Arme reichen nach vorn. */
export function stander(g: Geo, x: number, y: number, z: number, coat: number, hat: number, style: Parameters<typeof head>[5] = 'schirm', ry = 0, reach = 0.24): void {
  g.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) g.cyl(0.06, 0.065, 0.3, s * 0.08, 0, 0, 0x2a2b30, {}, 6);
    sitter(g, 0, 0.27, 0, coat, hat, style);
    for (const s of [-1, 1]) rod(g, [s * 0.16, 0.66, 0], [s * 0.14, 0.52, reach], 0.045, coat);
  });
}

/* ----------------------------------------------------------------- Fahrwerk */

/** Radsatz mit Spurkranz, Mitte in der Achse. Farbtupfer auf der Scheibe machen das Rollen sichtbar. */
export const wheelset = (r = WHEEL, seg = 14, disc = 0x4a2a26): Draw => (g) => {
  rod(g, [-0.6, 0, 0], [0.6, 0, 0], 0.045, 0x5a5d63);
  for (const s of [-1, 1]) {
    lathe(g, [[0, 0.045], [r - 0.05, 0.02], [r - 0.045, 0.055], [r, 0.055], [r, -0.055], [r + 0.03, -0.065], [r + 0.02, -0.09]], s * 0.555, 0, 0, 0x8b9096, shiny(0.8, { rz: (-s * Math.PI) / 2 }), seg);
    for (let i = 0; i < 3; i++) g.box(0.02, r * 0.34, r * 0.34, s * 0.585, Math.cos(i * 2.094) * r * 0.5 - r * 0.17, Math.sin(i * 2.094) * r * 0.5, disc, { rx: i * 2.094 });
  }
};
/** Drehgestellrahmen zwischen zwei Achsen bei z = ±`base`; Ursprung auf Gleismitte, Boden. */
export const bogie = (base = 0.42, color = 0x34373d): Draw => (g) => {
  const y = RAIL + WHEEL;
  for (const s of [-1, 1]) {
    profile(g, [[-base - 0.24, y - 0.02], [-base + 0.14, y - 0.06], [-0.18, y - 0.13], [0.18, y - 0.13], [base - 0.14, y - 0.06], [base + 0.24, y - 0.02], [base + 0.2, y + 0.12], [-base - 0.2, y + 0.12]], 0.07, color, {}, 0.012, s * 0.7);
    for (const z of [-base, base]) {
      soft(g, 0.1, 0.17, 0.17, s * 0.745, y - 0.08, z, 0x4a4e55, {}, 0.02);
      g.cyl(0.05, 0.05, 0.03, s * 0.8, y - 0.015, z, 0xc79a45, shiny(1, { rz: Math.PI / 2 }), 8);
    }
    for (let i = 0; i < 4; i++) g.box(0.1, 0.022, 0.42 - i * 0.09, s * 0.75, y - 0.1 + i * 0.034, 0, 0x6a6e75);
  }
  g.box(1.34, 0.1, 0.24, 0, y + 0.04, 0, color);
};
/** Zug- und Stoßvorrichtung an beiden Enden, `half` = halbe Wagenlänge mit Kasten */
export function buffers(g: Geo, len: number, color = 0x2b2d31, ends: readonly (1 | -1)[] = [1, -1]): void {
  for (const e of ends) {
    const z = e * (len / 2 - 0.1);
    for (const s of [-1, 1]) {
      g.cyl(0.055, 0.075, 0.13, s * 0.46, 0.6, z + e * 0.055, color, { rx: (e * Math.PI) / 2 }, 8);
      g.cyl(0.115, 0.115, 0.035, s * 0.46, 0.65, z + e * 0.14, 0x8d9298, shiny(0.7, { rx: Math.PI / 2 }), 10);
    }
    rod(g, [0, 0.66, z], [0, 0.6, z + e * 0.36], 0.035, 0x55595f);
    rim(g, 0.06, 0.018, 0, 0.6, z + e * 0.35, 0x6b7076, { ry: Math.PI / 2 });
    rod(g, [0.2, 0.62, z], [0.2, 0.42, z + e * 0.2], 0.022, 0x1b1c1f);
  }
}
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
