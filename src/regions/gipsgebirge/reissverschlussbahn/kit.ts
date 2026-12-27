import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3, WindowSpot } from '../../model.ts';

/** Baukasten des Areals: Gips in dicken Schichten, Messing, Garn. */
export { WARE } from '../../model.ts';
export type { Model, Part, Pose, V3 } from '../../model.ts';

export const C = {
  gips: 0xe9dfca, gipsWarm: 0xdcc6a2, gipsRosa: 0xd9b7a0, gipsGrau: 0xb9b2a6, unterputz: 0x9a7f63, schnee: 0xe6edf6,
  band: 0x1f4f58, bandHell: 0x2f6d76, garn: 0xe8c25a, messing: 0xcf9840, messingDunkel: 0x99682c, stahl: 0xaab6bd, eisen: 0x363d44,
  holz: 0x9a6436, holzHell: 0xc48a4e, holzDunkel: 0x57382a, rost: 0xd4622c, creme: 0xf2e4c4, papier: 0xf3e9d4, dunkel: 0x17120f, warm: 0xffbf73, gummi: 0xbb4a2e,
} as const;
/** Bleibt schneefrei */
export const DRY: Opt = { snow: 0 };
/** Innenraum: schneefrei und auch tags so hell, dass man hineinsehen kann */
export const INNEN: Opt = { snow: 0, glow: -0.3 };

export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/* ------------------------------------------------------------- Körper */
/** Geschlossener Körper aus Ringen gleicher Punktzahl, mit Deckeln. Die Wicklung stellt sich selbst richtig. */
export function loft(rings: readonly (readonly V3[])[], soft = false): THREE.BufferGeometry {
  const n = rings[0]!.length, pos: number[] = [], side: number[] = [], caps: number[] = [];
  for (const r of rings) for (const p of r) pos.push(...p);
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + ((i + 1) % n);
    side.push(a, b, b + n, a, b + n, a + n);
  }
  for (const [j, turn] of [[0, true], [rings.length - 1, false]] as const) {
    const flat = THREE.ShapeUtils.triangulateShape(plan(rings[j]!), []);
    for (const t of flat) caps.push(...(turn ? [t[2]!, t[1]!, t[0]!] : [t[0]!, t[1]!, t[2]!]).map((k) => j * n + k));
  }
  // triangulateShape dreht nach Umlaufsinn des Rings; beide Deckel daran ausrichten
  const v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  let vol = 0;
  const idx = [...side, ...caps];
  for (let i = 0; i < idx.length; i += 3) vol += v(idx[i]!).dot(v(idx[i + 1]!).cross(v(idx[i + 2]!)));
  const fix = (l: number[]) => { if (vol < 0) for (let i = 0; i < l.length; i += 3) [l[i], l[i + 1]] = [l[i + 1]!, l[i]!]; return l; };
  const mesh = (l: number[], smooth: boolean) => {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setIndex(l);
    if (smooth) b.computeVertexNormals();
    const f = b.toNonIndexed();
    if (!smooth) f.computeVertexNormals();
    return f;
  };
  const a = mesh(fix(side), soft), b = mesh(fix(caps), false), out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) out.setAttribute(name, new THREE.Float32BufferAttribute([...a.getAttribute(name).array, ...b.getAttribute(name).array], 3));
  return out;
}
/** Ring in seiner eigenen Ebene, für die Deckel */
function plan(r: readonly V3[]): THREE.Vector2[] {
  const p = r.map((q) => new THREE.Vector3(...q)), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const q of p) c.addScaledVector(q, 1 / p.length);
  p.forEach((q, i) => n.add(q.clone().sub(c).cross(p[(i + 1) % p.length]!.clone().sub(c))));
  n.normalize();
  const u = p.map((q) => q.clone().sub(c)).reduce((a, b) => (b.lengthSq() > a.lengthSq() ? b : a)).clone().normalize(), w = n.clone().cross(u);
  return p.map((q) => new THREE.Vector2(q.clone().sub(c).dot(u), q.clone().sub(c).dot(w)));
}
export const put = (g: Geo, b: THREE.BufferGeometry, color: number, o?: Opt, at: V3 = [0, 0, 0]): void => { g.add(b, ...at, 1, 1, 1, color, o); };

/** Rechteck mit runden Ecken, gegen den Uhrzeigersinn, `n` Punkte je Ecke */
export function eckig(w: number, d: number, r: number, n = 3): [number, number][] {
  const out: [number, number][] = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const)
    for (let i = 0; i < n; i++) {
      const a = ((a0 + i / (n - 1)) * Math.PI) / 2;
      out.push([sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]);
    }
  return out;
}
/** Eine Lage Gips: quillt an der Kante etwas heraus. y ist die Unterkante. */
export function schicht(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Opt & { quell?: number; r?: number; n?: number } = {}): void {
  const q = o.quell ?? 0.05, r = Math.min(o.r ?? 0.14, w / 2.01, d / 2.01), e = eckig(w, d, r, o.n ?? 3);
  const ring = (k: number, yy: number): V3[] => e.map(([a, b]) => [a + Math.sign(a) * k, yy, b + Math.sign(b) * k]);
  put(g, loft([ring(-q * 0.4, 0), ring(q, h * 0.3), ring(q, h * 0.72), ring(-q * 0.4, h)], true), color, o, [x, y, z]);
}
/** Wand oder Sockel aus mehreren Lagen in wechselnden Tönen */
export const TONE = [C.gipsWarm, C.gips, C.gipsRosa, C.gips, C.gipsGrau, C.gips] as const;
export function lagen(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, n: number, o: Opt & { from?: number; quell?: number; r?: number; n?: number } = {}): void {
  for (let i = 0; i < n; i++) schicht(g, w, h / n, d, x, y + (i * h) / n, z, TONE[(i + (o.from ?? 0)) % TONE.length]!, { snow: 0.25, ...o });
}
/** Gips, der beim Tropfen fest wurde. (x, y, z) ist der Ansatz oben. */
export function nase(g: Geo, x: number, y: number, z: number, l: number, r: number, color: number = C.schnee, o: Opt = {}): void {
  g.cyl(r, r * 0.75, l, x, y - l, z, color, o, 6);
  g.ball(r * 0.95, x, y - l, z, color, { ...o, ry: Math.PI / 6 }, 6);
}
/** Reihe von Nasen unterschiedlicher Länge von a nach b */
export function nasen(g: Geo, a: V3, b: V3, n: number, l: number, r: number, color?: number, o?: Opt): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, k = 0.35 + ((i * 7 + 3) % 5) * 0.16;
    nase(g, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, l * k, r * (0.75 + ((i * 3) % 4) * 0.12), color, o);
  }
}
/** Drehkörper aus (Radius, Höhe) von unten nach oben */
export function dreh(g: Geo, p: readonly (readonly [number, number])[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number } = {}): void {
  put(g, new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), o.seg ?? 20).toNonIndexed(), color, o, [x, y, z]);
}
export function rohr(g: Geo, p: readonly V3[], r: number, color: number, o: Opt & { n?: number; seg?: number } = {}): void {
  const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), false, 'centripetal');
  put(g, new THREE.TubeGeometry(c, o.n ?? p.length * 4, r, o.seg ?? 7).toNonIndexed(), color, o);
}
/** Platte mit Umriss in xy, Dicke mittig um z = 0 */
export function platte(p: readonly (readonly [number, number])[], t: number, holes: readonly (readonly (readonly [number, number])[])[] = [], bevel = 0): THREE.BufferGeometry {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -t / 2 + bevel);
  return g.index ? g.toNonIndexed() : g;
}
export const kreis = (r: number, x = 0, y = 0, n = 14): [number, number][] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);

/** Dünner Vierkantstab, halb so teuer wie `Geo.beam` */
export function stab(g: Geo, a: V3, b: V3, w: number, color: number, o: Opt = DRY): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  g.box(w, w, l, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - w / 2, (a[2] + b[2]) / 2, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}

/* ------------------------------------------------------ Wiederkehrendes */
/** Becher mit Inhalt */
export function becher(g: Geo, x: number, y: number, z: number, color: number, o: Opt = INNEN): void {
  g.cyl(0.07, 0.06, 0.13, x, y, z, color, o, 8);
  g.cyl(0.055, 0.055, 0.01, x, y + 0.128, z, 0x6b3a22, o, 8);
}
/** Schichttorte, die Spezialität der Hütte. Höhe rund 0,16 je Lage. */
export function torte(g: Geo, x: number, y: number, z: number, n: number, r: number, o: Opt = INNEN): void {
  for (let i = 0; i < n; i++) {
    g.cyl(r, r, 0.1, x, y + i * 0.15, z, i % 2 ? 0xb5733c : 0xd89a52, o, 14);
    g.cyl(r * 1.04, r * 1.04, 0.05, x, y + 0.1 + i * 0.15, z, 0xfaf0e2, o, 14);
  }
  g.ball(0.06, x, y + n * 0.15 + 0.05, z, 0xc8302a, o, 7);
}
/** Garnrolle, stehend */
export function rolle(g: Geo, x: number, y: number, z: number, r: number, h: number, color: number, o: Opt = {}): void {
  for (const q of [0, h * 0.86]) g.cyl(r, r, h * 0.14, x, y + q, z, C.holzHell, o, 12);
  g.cyl(r * 0.78, r * 0.78, h * 0.72, x, y + h * 0.14, z, color, { ...o, snow: 0 }, 12);
}
/** Laterne an kurzem Haken */
export function laterne(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.cone(0.17 * k, 0.14 * k, x, y + 0.24 * k, z, C.eisen, { snow: 0.4 }, 8);
  g.cyl(0.11 * k, 0.09 * k, 0.24 * k, x, y, z, C.warm, { glow: 2.4, snow: 0 }, 8);
  g.cyl(0.13 * k, 0.13 * k, 0.04 * k, x, y - 0.04 * k, z, C.eisen, DRY, 8);
}
export function schneeschuh(g: Geo, x: number, y: number, z: number, k: number, color: number, o: Opt = {}): void {
  const p: V3[] = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2, tip = Math.cos(a);
    return [Math.sin(a) * 0.17 * k * (tip < 0 ? 1 - 0.55 * tip * tip : 1), (0.42 + tip * 0.42) * k, 0];
  });
  const m = { ...DRY, ...o };
  g.at(x, y, z, o.ry ?? 0, () => {
    const q = { ...m, ry: 0 };
    for (let i = 1; i < p.length; i++) stab(g, p[i - 1]!, p[i]!, 0.036 * k, color, q);
    for (let i = -1; i < 2; i++) stab(g, [i * 0.075 * k, 0.2 * k, 0], [i * 0.075 * k, 0.78 * k, 0], 0.012 * k, C.papier, q);
    for (let i = 0; i < 6; i++) stab(g, [-0.14 * k, (0.24 + i * 0.09) * k, 0], [0.14 * k, (0.24 + i * 0.09) * k, 0], 0.012 * k, C.papier, q);
    g.box(0.2 * k, 0.07 * k, 0.03 * k, 0, 0.42 * k, 0.012 * k, C.holzDunkel, q);
  });
}
