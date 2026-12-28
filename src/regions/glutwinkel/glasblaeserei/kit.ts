import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';

export { WARE } from '../../model.ts';
export type { V3 } from '../../model.ts';

export const F = {
  ton: 0xb5603a, tonHell: 0xcb7a4e, tonInnen: 0xd2a27a, ziegel: 0xa8644a, ziegelDunkel: 0x7a4632, fuge: 0xd8b795, kreme: 0xf3e6cc,
  holz: 0xa8713c, holzHell: 0xd3a566, holzDunkel: 0x6a432a, eisen: 0x363b42, stahl: 0xaeb8bf, messing: 0xd9a441, kork: 0xc08a52, pappe: 0xa7a59a, pappeDunkel: 0x85847b,
  silber: 0xdfe6ea, rot: 0xc8302a, gold: 0xe2a62e, blau: 0x3568a8, violett: 0x7d4a90, gruen: 0x3f9a62, schnee: 0xe8eef6, warm: 0xffb968, dunkel: 0x1c1512,
} as const;
/** Kein Schnee. Für Glas heißt das zugleich: steht drinnen. */
export const DRY: Opt = { snow: 0 };

/**
 * Bauwerk mit Glas. Glas kommt nicht in `base` und `detail`, weil es ein eigenes Material hat;
 * `glass` gehört zur Grundform, `clear` ist durchsichtig und gehört zur Nähe.
 */
export type GlassModel<S> = Model<S> & {
  readonly glass: (g: Geo) => void;
  readonly clear: (g: Geo) => void;
  readonly stacks: readonly Stack<S>[];
  /** Bewegte Teile, die nicht lackiert sind */
  readonly skins: Readonly<Record<string, 'glas' | 'heiss'>>;
  /** Farbe des heißen Glases, 0 kalt … 1 gelb */
  readonly heat: (state: S) => number;
};
/** Gezählter Vorrat: ein Netz, gezeichnet werden die ersten `count` Stück. */
export type Stack<S> = { readonly name: string; readonly skin: 'glas' | 'lack'; readonly near: boolean; readonly size: number; readonly each: (g: Geo, i: number) => void; readonly count: (state: S) => number };

/* ---------------------------------------------------------------- Formen */
export type P2 = readonly [r: number, y: number];
/** Drehkörper aus (Radius, Höhe). Von unten nach oben gelesen liegt außen vorn, von oben nach unten innen. `half` begrenzt ihn auf ± um −z. */
export function lathe(p: readonly P2[], seg: number, half = Math.PI): THREE.BufferGeometry {
  return new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg, Math.PI - half, half * 2).toNonIndexed();
}
export function turned(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o: Opt = {}, seg = 14): void {
  const q = lathe(p, seg);
  g.add(q, x, y, z, 1, 1, 1, color, o);
  q.dispose();
}
/** Glatte Linie durch wenige Punkte, für Geblasenes */
export const flow = (p: readonly P2[], n: number): P2[] => new THREE.SplineCurve(p.map((v) => new THREE.Vector2(...v))).getPoints(n).map((v) => [Math.max(0, v.x), v.y]);
export function tube(g: Geo, p: readonly V3[], r: number, color: number, o: Opt = {}, n = 16, seg = 7): void {
  const q = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v)), false, 'catmullrom', 0.4), n, r, seg).toNonIndexed();
  g.add(q, 0, 0, 0, 1, 1, 1, color, o);
  q.dispose();
}

const ohneBoden = new Map<string, THREE.BufferGeometry>();
/** Wie `Geo.cyl`, aber unten offen: für alles, was auf einer Kugel sitzt */
function kappe(g: Geo, rt: number, rb: number, h: number, x: number, y: number, z: number, color: number, o: Opt, seg: number): void {
  const k = (rt / rb).toFixed(3), key = `${k}/${seg}`;
  let q = ohneBoden.get(key);
  if (!q) {
    q = new THREE.CylinderGeometry(rt / rb, 1, 1, seg).toNonIndexed();
    // Reihenfolge in three: Mantel (2 je Seite), oberer Deckel, unterer Deckel (je 1)
    for (const [name, a] of Object.entries(q.attributes)) q.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, seg * 9 * a.itemSize), a.itemSize));
    ohneBoden.set(key, q);
  }
  g.add(q, x, y + h / 2, z, rb, h, rb, color, o);
}
const HALM = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).rotateX(Math.PI / 2).toNonIndexed();
/** Balken wie `Geo.beam`, vierkantig und ohne Enden, ein Drittel der Dreiecke: für Dünnes, das zu Dutzenden liegt */
export function halm(g: Geo, a: V3, b: V3, r: number, color: number, o: Opt = DRY): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  g.add(HALM, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
/** Eigene grobe Öse: Es gibt sechzig davon, und Geo.torus hat 216 Dreiecke. */
const OESE = new THREE.TorusGeometry(0.1, 0.025, 4, 9).toNonIndexed();
/** Kleiner Ring aus Draht oder Kork, ein Drittel der Dreiecke von `Geo.torus` */
export const ring = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = {}): void => void g.add(OESE, x, y, z, r * 10, r * 10, r * 10, color, o);
/** Christbaumkugel mit Krone und Öse, Mittelpunkt bei x, y, z */
export function bauble(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = {}, seg = 16): void {
  g.ball(r, x, y, z, color, o, seg);
  const cap = { snow: 0, ry: o.ry ?? 0 };
  kappe(g, r * 0.2, r * 0.22, r * 0.2, x, y + r * 0.94, z, F.gold, cap, 9);
  g.add(OESE, x, y + r * 1.22, z, r, r, r, F.gold, cap);
}
/** Lackierter Streifen zwischen zwei Breitengraden (rad) */
export function zone(g: Geo, r: number, x: number, y: number, z: number, lat0: number, lat1: number, color: number, o: Opt = DRY, seg = 20): void {
  const n = Math.max(1, Math.ceil((lat1 - lat0) / 0.22));
  turned(g, Array.from({ length: n + 1 }, (_, i) => {
    const a = lat0 + ((lat1 - lat0) * i) / n;
    return [Math.cos(a) * r * 1.012, Math.sin(a) * r * 1.012] as const;
  }), x, y, z, color, o, seg);
}
/** Flacher Farbtupfer auf der Kugel. `n` Ecken: 4 Raute, 12 Punkt */
export function dab(g: Geo, r: number, x: number, y: number, z: number, lat: number, lon: number, s: number, color: number, n = 10, o: Opt = DRY): void {
  const c = Math.cos(lat), k = r * 1.0;
  kappe(g, s * 0.9, s, 0.02, x + Math.sin(lon) * c * k, y + Math.sin(lat) * k - 0.01, z + Math.cos(lon) * c * k, color, { ...o, ry: lon, rx: Math.PI / 2 - lat }, n);
}
/** Sechszackige Flocke in der xy-Ebene */
export function flake(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = DRY): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    g.beam([x, y, z], [x + c * r, y + s * r, z], r * 0.055, color, o);
    for (const k of [-1, 1]) {
      const b = a + k * 0.9;
      g.beam([x + c * r * 0.58, y + s * r * 0.58, z], [x + c * r * 0.58 + Math.cos(b) * r * 0.34, y + s * r * 0.58 + Math.sin(b) * r * 0.34, z], r * 0.045, color, o);
    }
  }
}
/** Der rote Faden: ein Endchen Nähgarn mit Papierschild. Das Wort zeigt die Oberfläche. */
export function threadEnd(g: Geo, x: number, y: number, z: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    const p: V3[] = [[0, 0, 0], [0.1, -0.1, 0.06], [0.04, -0.24, 0.1], [0.12, -0.34, 0.09]];
    for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.018, F.rot, DRY);
    g.box(0.24, 0.3, 0.012, 0.12, -0.64, 0.09, F.kreme, { snow: 0, rz: 0.12 });
    g.box(0.15, 0.03, 0.02, 0.12, -0.48, 0.09, F.blau, { snow: 0, rz: 0.12 });
  });
}
