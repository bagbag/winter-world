import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { slabShape } from '../../../view/houses/shapes.ts';
import type { Draw } from '../../contract.ts';
import type { Model, V3 } from '../../model.ts';

/** Gemeinsames von Post und Schule: Farben, Platten, Glas, Lampen, gemalte Wünsche. */
export const C = {
  gelb: 0xe0b23a, blau: 0x2f4a6a, creme: 0xf1e7cf, weiss: 0xf6f1e6, papier: 0xf5ecd8, himmel: 0x3f78b8, rot: 0xc8302a, gruen: 0x3f8a5a, orange: 0xe8842a, lila: 0x7a5a9a,
  holz: 0xb98650, holzDunkel: 0x6b452b, diele: 0xa3764a, eisen: 0x2b2f33, messing: 0xd0a23e, stein: 0x8d877f, schnee: 0xe6edf6, tafel: 0x2c3f36, dunkel: 0x1d1b1a, haut: 0xe3b48f, birne: 0xffd9a0, gummi: 0x2b2b2f,
} as const;
export const HOLZ: Opt = { stuff: 'holz', snow: 0.4 }, BRETT: Opt = { stuff: 'bretter', snow: 0 }, METALL: Opt = { stuff: 'metall', snow: 0.3 }, STEIN: Opt = { stuff: 'stein', snow: 0.8 }, STOFF: Opt = { stuff: 'stoff', snow: 0 }, WEISS: Opt = { stuff: 'schnee' };
/** Drinnen: ohne Schnee */
export const INNEN: Opt = { stuff: 'holz', snow: 0 }, KAHL: Opt = { snow: 0 };
export const times = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) f(i); };
/** Wiederholbares Streuen, 0…1 */
export const streu = (n: number): number => {
  const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};
export const still = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const;

const FLACH = new THREE.PlaneGeometry(1, 1).toNonIndexed(), SCHEIBE = new THREE.CircleGeometry(1, 14).toNonIndexed();
/** Aufgemaltes nach +z; y ist die Mitte. */
export const fleck = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o: Opt = KAHL): void => void g.add(FLACH, x, y, z, w, h, 1, color, o);
export const punkt = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = KAHL): void => void g.add(SCHEIBE, x, y, z, r, r, 1, color, o);

/** Waagerechte Platte über einem Vieleck aus (x, z), von oben gesehen im Uhrzeigersinn. y ist die Unterkante. */
export function platte(g: Geo, ecken: readonly (readonly [x: number, z: number])[], y: number, dicke: number, color: number, o?: Opt): void {
  g.add(slabShape(ecken.map(([x, z]) => [x, -z] as const).reverse(), dicke, true), 0, y, 0, 1, 1, 1, color, { rx: -Math.PI / 2, ...o });
}
/** Hängelampe aus Emaille an einer Schnur bis `oben`; y ist die Unterkante. */
export function lampe(g: Geo, x: number, y: number, z: number, oben: number, color: number): void {
  g.beam([x, y + 0.13, z], [x, oben, z], 0.01, C.dunkel, KAHL);
  g.cyl(0.045, 0.17, 0.13, x, y, z, color, { stuff: 'metall', snow: 0 }, 16);
  g.ball(0.07, x, y, z, C.birne, { glow: 3.6, snow: 0 }, 10);
}
/** Glasscheibe w × h, Mitte bei x, y, z */
export type Scheibe = { readonly w: number; readonly h: number; readonly at: V3; readonly ry: number };

/** Was Kinder sich wünschen, als Bild auf dem Zettel: Ball, Bär, Auto, Kreisel. */
export function wunsch(g: Geo, art: number, s: number, z = 0.002): void {
  const o = KAHL;
  if (art === 0) punkt(g, 0.36 * s, 0, 0, z, C.rot), fleck(g, 0.7 * s, 0.13 * s, 0, 0, z * 1.6, C.weiss);
  else if (art === 1) {
    punkt(g, 0.32 * s, 0, -0.03 * s, z, 0x8a5a34);
    for (const k of [-1, 1]) punkt(g, 0.13 * s, k * 0.25 * s, 0.25 * s, z, 0x8a5a34), punkt(g, 0.045 * s, k * 0.12 * s, 0.04 * s, z * 1.6, C.dunkel);
    punkt(g, 0.12 * s, 0, -0.12 * s, z * 1.6, 0xe0bf90);
  } else if (art === 2) {
    fleck(g, 0.8 * s, 0.24 * s, 0, -0.04 * s, z, C.himmel), fleck(g, 0.4 * s, 0.22 * s, -0.04 * s, 0.17 * s, z, C.himmel);
    for (const k of [-1, 1]) punkt(g, 0.12 * s, k * 0.23 * s, -0.17 * s, z * 1.6, C.dunkel);
  } else {
    fleck(g, 0.46 * s, 0.46 * s, 0, 0, z, C.gruen, { ...o, rz: Math.PI / 4 }), fleck(g, 0.62 * s, 0.11 * s, 0, 0, z * 1.6, C.messing), fleck(g, 0.07 * s, 0.26 * s, 0, 0.4 * s, z, C.holzDunkel);
  }
}
const FARBEN = [C.papier, C.weiss, C.himmel, C.papier, 0xf0c9a0, C.weiss, 0xe9d9e4] as const;
const HINGELEGT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
/** Ein Wunschzettel, liegend in der xz-Ebene. `n` bestimmt Farbe und Bild. */
export function zettel(g: Geo, x: number, y: number, z: number, n: number, o: Opt = {}, bild = false): void {
  g.box(0.19, 0.008, 0.14, x, y, z, FARBEN[n % FARBEN.length]!, { snow: 0, ...o });
  if (!bild) return;
  // Das Bild liegt auf dem Blatt, wie schräg es auch steht.
  const lage = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'));
  const ab = new THREE.Vector3(0, 0.0065, 0).applyQuaternion(lage), e = new THREE.Euler().setFromQuaternion(lage.multiply(HINGELEGT), 'YXZ');
  punkt(g, 0.035, x + ab.x, y + 0.004 + ab.y, z + ab.z, [C.rot, C.gruen, C.himmel, C.orange][n % 4]!, { snow: 0, rx: e.x, ry: e.y, rz: e.z });
}
/** Haufen aus `n` Zetteln auf einer flachen Kuppe */
export function haufen(g: Geo, x: number, z: number, rx: number, rz: number, h: number, n: number, saat: number, y = 0): void {
  times(n, (i) => {
    const a = i * 2.399, r = Math.sqrt((i + 0.5) / n), k = streu(i + saat), hoch = h * (1 - r * r);
    zettel(g, x + Math.cos(a) * r * rx, y + hoch + ((i * 3) % 5) * 0.006, z + Math.sin(a) * r * rz, Math.floor(k * 97), { ry: k * 6.3, rx: Math.sin(a) * r * h * 0.8 / rz + (streu(i + saat + 9) - 0.5) * 0.7, rz: -Math.cos(a) * r * h * 0.8 / rx + (streu(i + saat + 5) - 0.5) * 0.7 }, i % 3 === 0);
  });
}
/** Sack Post, stehend; y ist die Unterkante. */
export function sack(g: Geo, x: number, y: number, z: number, s: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    g.ball(0.24, 0, 0.2, 0, 0xc7ab7c, { ...STOFF, snow: 0.3, sy: 1.1, sz: 0.85 }, 12);
    g.cyl(0.16, 0.1, 0.12, 0, 0.4, 0, 0xc7ab7c, STOFF, 12);
    g.torus(0.105, 0.018, 0, 0.42, 0, C.rot, { snow: 0, rx: Math.PI / 2 });
    times(5, (i) => zettel(g, (i - 2) * 0.045, 0.53, (i - 1) * 0.009, i * 3 + 1, { rx: Math.PI / 2, rz: (i - 2) * 0.25, ry: 0.2 * i }));
  }, s);
}

const formen = new Map<string, THREE.BufferGeometry>();
const form = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let f = formen.get(key);
  if (!f) formen.set(key, (f = make()).index ? (f = f.toNonIndexed()) : f);
  return f;
};
/** Drehkörper aus (Halbmesser, Höhe); y ist sein Fuß. */
export function gedreht(g: Geo, profil: readonly (readonly [r: number, h: number])[], x: number, y: number, z: number, color: number, o: Opt = KAHL, seg = 8): void {
  g.add(form(`dreh${seg}/${profil.join(';')}`, () => new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), seg)), x, y, z, 1, 1, 1, color, o);
}
/** Ein Glied einer Papierkette: Streifen, zum Ring geklebt, Achse entlang x */
export function glied(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = KAHL): void {
  // Außen und innen: Papier hat zwei Seiten.
  g.add(form('glied', () => new THREE.LatheGeometry([[1, -0.4], [1, 0.4], [0.94, 0.4], [0.94, -0.4]].map(([a, b]) => new THREE.Vector2(a, b)), 7).rotateZ(Math.PI / 2)), x, y, z, r, r, r, color, o);
}
/** Sechszackiger Stern aus zwei Papierdreiecken, von beiden Seiten zu sehen, nach ±z */
export function papierstern(g: Geo, r: number, x: number, y: number, z: number, color: number, rz: number): void {
  const f = form('dreieck', () => new THREE.CircleGeometry(1, 3));
  for (const k of [0, 1]) for (const s of [0, 1]) g.add(f, x, y, z + (s ? -1 : 1) * (0.002 + k * 0.003), r, r, 1, color, { snow: 0, ry: s * Math.PI, rz: (s ? -1 : 1) * rz + k * Math.PI });
}
const FALZ: readonly V3[] = [[0.9, 0.9, 0.9], [0.82, 0.82, 0.82], [1, 1, 1], [0.82, 0.82, 0.82]], BILD: readonly V3[] = [[0.75, 0.1, 0.08], [0.12, 0.4, 0.16], [0.1, 0.28, 0.6]];
/** Post auf einem Haufen, von oben gesehen: Art 0 ist ein praller Umschlag, 1 bis 3 sind Zettel mit Bild. `dreh` 0…4 dreht das Blatt in seiner Ebene. */
const post = (art: number, dreh: number): THREE.BufferGeometry => form(`post${art}/${dreh}`, () => {
  const pos: number[] = [], col: number[] = [], w = 0.095, d = 0.068;
  const tri = (a: V3, b: V3, c: V3, ton: V3) => { pos.push(...a, ...b, ...c); col.push(...ton, ...ton, ...ton); };
  const e: V3[] = [[-w, 0, d], [w, 0, d], [w, 0, -d], [-w, 0, -d]];
  if (art === 0) e.forEach((a, i) => tri(a, e[(i + 1) % 4]!, [0, 0.016, 0.012], FALZ[i]!));
  else {
    tri(e[0]!, e[1]!, e[2]!, [1, 1, 1]), tri(e[0]!, e[2]!, e[3]!, [1, 1, 1]);
    // Ball, Tanne, Paket
    const n = [7, 3, 4][art - 1]!, ton = BILD[art - 1]!, ecke = (i: number): V3 => { const a = (i / n) * Math.PI * 2 + (art === 3 ? Math.PI / 4 : 0); return [Math.sin(a) * 0.04, 0.004, -Math.cos(a) * 0.04]; };
    for (let i = 0; i < n; i++) tri([0, 0.004, 0], ecke(i + 1), ecke(i), ton);
  }
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  f.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  f.computeVertexNormals();
  return f.rotateY(dreh * 1.26 + 0.3);
});
/** Hügel aus Post auf der vorderen oberen Schale eines Ellipsoids. Jedes Blatt liegt auf, statt darin zu versinken. */
export function hügel(g: Geo, mitte: V3, halb: V3, n: number, saat: number): void {
  times(n, (i) => {
    const v = 1 - (i + 0.5) / n, a = i * 2.399963, s = Math.sqrt(1 - v * v), d: V3 = [Math.cos(a) * s, v, Math.sin(a) * s];
    if (d[2] < -0.3 && v < 0.75) return;
    const k = streu(i + saat), l = Math.hypot(d[0] / halb[0], d[1] / halb[1], d[2] / halb[2]), hoch = 1.005 + ((i * 5) % 13) * 0.0035;
    g.add(post(k < 0.6 ? 0 : 1 + (i % 3), Math.floor(streu(i + saat + 5) * 5)), mitte[0] + d[0] * halb[0] * hoch, mitte[1] + d[1] * halb[1] * hoch, mitte[2] + d[2] * halb[2] * hoch, 1, 1, 1, k < 0.6 ? POSTFARBEN[Math.floor(k * 97) % POSTFARBEN.length]! : C.weiss, {
      snow: 0, ry: Math.atan2(d[0] / halb[0], d[2] / halb[2]), rx: Math.acos(Math.min(1, d[1] / halb[1] / l)) + (streu(i + saat + 7) - 0.5) * 0.35, rz: (streu(i + saat + 9) - 0.5) * 0.4,
    });
  });
}
const POSTFARBEN = [C.papier, 0xe6cfa2, C.weiss, 0xd9b27c, C.papier, 0x9db7c4, 0xe9c3b0, 0xe6cfa2] as const;

/** Alles in diesem Bauwerk hängt am Stromviertel `q` statt an dem des Grundstücks. */
export const amNetz = (q: number, draw: Draw): Draw => (g) => {
  const alt = g.q;
  g.q = q;
  draw(g);
  g.q = alt;
};
export const imViertel = <S>(m: Model<S>, q: number): Model<S> => ({ ...m, base: amNetz(q, m.base), detail: amNetz(q, m.detail), parts: m.parts.map((p) => ({ ...p, draw: amNetz(q, p.draw) })) });
