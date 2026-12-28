import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';

/** Gemeinsames des Bahnhofs: Farben, Platten mit Öffnungen, Fenster, Bänke, Koffer. */
export type Draw = (g: Geo) => void;
/** Echtes Glas braucht ein durchsichtiges Netz, siehe `glas.ts`. Ohne es bleiben die Rahmen offen, sonst fehlt nichts. */
export type GlassModel<S = void> = Model<S> & { readonly glass: Draw };

export const C = {
  ziegel: 0xa8553d, ziegelDunkel: 0x8a4231, stein: 0xe0d0b2, sockel: 0x837c74, schiefer: 0x4c5560, schnee: 0xe6edf6,
  eisen: 0x2f5a4c, eisenDunkel: 0x203a32, rahmen: 0xefe6d2, holz: 0x8a5a34, holzHell: 0xb98650, holzDunkel: 0x5c3a26, messing: 0xd9a441,
  kupfer: 0x5d9484, kessel: 0xb9683c, papier: 0xf5ecd8, dunkel: 0x1d1714, stahl: 0xb4bcc2, warm: 0xffc177, birne: 0xffe6c4, feuer: 0xff8a3c, tanne: 0x2c5b38,
} as const;
/** Fußboden der Halle und Oberkante des Bahnsteigs */
export const FLOOR = 0.3;

/** Unter Dach bleibt kein Schnee liegen. */
export const dry = (fn: Draw): Draw => (g) => {
  const s = g.snow;
  g.snow = 0;
  fn(g);
  g.snow = s;
};

/* --------------------------------------------------------------- Flächen */
export type P2 = readonly [x: number, y: number];
export const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const arc = (r: number, x: number, y: number, from: number, to: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / n) * r, y + Math.sin(from + ((to - from) * i) / n) * r]);
export const disc = (r: number, x = 0, y = 0, n = 20): P2[] => arc(r, x, y, 0, TAU, n).slice(0, n);

const shapeOf = (p: readonly P2[], holes: readonly (readonly P2[])[]): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
/** Platte in der xy-Ebene mit Öffnungen, von z bis z + depth */
export function plate(g: Geo, p: readonly P2[], holes: readonly (readonly P2[])[], z: number, depth: number, color: number, o?: Opt): void {
  const q = new THREE.ExtrudeGeometry(shapeOf(p, holes), { depth, bevelEnabled: false, curveSegments: 1 });
  g.add(q.index ? q.toNonIndexed() : q, 0, 0, z, 1, 1, 1, color, o);
  q.dispose();
}
/** Flaches Bild ohne Rückseite */
export function flat(g: Geo, p: readonly P2[], z: number, color: number, o?: Opt): void {
  const q = new THREE.ShapeGeometry(shapeOf(p, []), 1);
  g.add(q.toNonIndexed(), 0, 0, z, 1, 1, 1, color, o);
  q.dispose();
}
/** Drehkörper aus (Radius, Höhe), von unten nach oben */
export function lathe(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, seg = 14, o?: Opt): void {
  g.add(new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg).toNonIndexed(), x, y, z, 1, 1, 1, color, o);
}
const QUAD = new THREE.PlaneGeometry(1, 1).toNonIndexed(), LYING = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).toNonIndexed();
/** Aufgemaltes nach +z: zwei Dreiecke statt eines Kastens; y ist die Mitte. */
export const mark = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(QUAD, x, y, z, w, h, 1, color, o);
/** Aufgemaltes auf dem Boden */
export const patch = (g: Geo, w: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(LYING, x, y, z, w, 1, d, color, o);
/* Sparformen: Es fehlt nur, was in der Einbaulage niemand sieht. */
const FLECK = new THREE.CircleGeometry(1, 8).toNonIndexed(), STAB = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2).toNonIndexed();
/** Runde Marke nach +z; mit `rx: -Math.PI / 2` liegt sie. (x, y, z) ist die Mitte. */
export const fleck = (g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(FLECK, x, y, z, r, r, 1, color, o);
/** Dünner Stab ohne Endflächen, sonst wie `beam` */
export function stab(g: Geo, a: V3, b: V3, r: number, color: number, o?: Opt): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  g.add(STAB, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
/** Wie `lathe`, aber ohne die Dreiecke, die an der Achse zu Strichen zusammenfallen */
export function dreh(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, seg = 10, o?: Opt): void {
  const q = new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg), at = q.getAttribute('position'), i = q.index!.array, keep: number[] = [];
  const same = (a: number, b: number) => Math.hypot(at.getX(a) - at.getX(b), at.getY(a) - at.getY(b), at.getZ(a) - at.getZ(b)) < 1e-6;
  for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [i[k]!, i[k + 1]!, i[k + 2]!]; if (!same(a, b) && !same(b, c) && !same(a, c)) keep.push(a, b, c); }
  g.add(q.setIndex(keep).toNonIndexed(), x, y, z, 1, 1, 1, color, o);
}
/** Halbkugel ohne Boden, Scheitel nach +y: Knäufe, Bonbons, Blätter */
const KUPPE = new THREE.SphereGeometry(1, 6, 2, 0, TAU, 0, Math.PI / 2).toNonIndexed();
export const kuppe = (g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(KUPPE, x, y, z, r, r, r, color, o);
/** Gebogener Draht durch die Punkte, mit `n` Abschnitten */
export function draht(g: Geo, p: readonly V3[], r: number, color: number, n: number, o?: Opt): void {
  g.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v)), false, 'centripetal'), n, r, 5).toNonIndexed(), 0, 0, 0, 1, 1, 1, color, o);
}
/** Quader ohne Rückseite (−z) und Boden; y ist die Unterkante. */
const VORN = ((): THREE.BufferGeometry => {
  const b = new THREE.BoxGeometry(1, 1, 1), i = Array.from(b.index!.array);
  b.setIndex([...i.slice(0, 18), ...i.slice(24, 30)]);
  return b.toNonIndexed();
})();
export const vorn = (g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(VORN, x, y + h / 2, z, w, h, d, color, o);
/** Füllung mit schrägen Kanten nach +z, für Schubladen, Türen und Theken; (x, y) ist die Mitte, z der Grund. */
const KASSETTE = ((): THREE.BufferGeometry => {
  const o = [[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]], i = o.map(([x, y]) => [x! * 0.76, y! * 0.76, 1]), v: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  quad(i[0]!, i[1]!, i[2]!, i[3]!);
  for (let k = 0; k < 4; k++) quad(o[k]!, o[(k + 1) % 4]!, i[(k + 1) % 4]!, i[k]!);
  const b = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  b.computeVertexNormals();
  return b;
})();
export const kassette = (g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o?: Opt, tief = 0.025): void => void g.add(KASSETTE, x, y, z, w, h, tief, color, { stuff: 'holz', ...o });
/** Papierstreifen entlang der Punkte, `b` breit. Wo er steil fällt, darf er nicht seitlich wandern, sonst verdreht er sich. */
export function streifen(g: Geo, p: readonly V3[], b: number, color: number): void {
  for (let i = 1; i < p.length; i++) {
    const [ax, ay, az] = p[i - 1]!, [bx, by, bz] = p[i]!, dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    vorn(g, b, 0.003, l + 0.006, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, color, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
  }
}
/** Dielen zwischen den Wänden, einzeln gefärbt, mit Fugen zum dunklen Grund; `hell` ist der ausgetretene Weg in z. */
export function dielen(g: Geo, x0: number, x1: number, seed: number, hell: readonly [number, number]): void {
  const r = makeRng(seed);
  for (let i = 0; i < 17; i++) {
    const z = -1.35 + i * 0.18, worn = z > hell[0] && z < hell[1];
    for (let x = x0, k = 0; x < x1 - 0.05; k++) {
      const rest = x1 - x, n = rest < 0.7 ? rest : Math.min(rest, k ? r.range(0.8, 1.5) : r.range(0.4, 1.3));
      patch(g, n - 0.008, 0.172, x + n / 2, FLOOR + 0.006, z, worn ? r.pick([0xa3744a, 0x99693f]) : r.pick([0x845635, 0x92623c, 0x7a4e30]), { stuff: 'holz' });
      x += n;
    }
  }
}
/** Bahnerlaterne; y ist ihr Fuß. Sie brennt mit Petroleum, die Quelle dazu (`kerze`) gehört in den Raumplan. */
export function laterne(g: Geo, x: number, y: number, z: number, color: number, s = 1): void {
  g.at(x, y, z, 0.4, () => {
    dreh(g, [[0.062, 0], [0.064, 0.022], [0.044, 0.036]], 0, 0, 0, color, 8, { stuff: 'metall' });
    dreh(g, [[0.042, 0.034], [0.051, 0.08], [0.042, 0.132]], 0, 0, 0, 0xffc27a, 8, { glow: 2.4 });
    dreh(g, [[0.064, 0.128], [0.046, 0.158], [0.021, 0.172], [0.021, 0.196], [0, 0.2]], 0, 0, 0, color, 8, { stuff: 'metall' });
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4), c = Math.cos(a) * 0.056, d = Math.sin(a) * 0.056; stab(g, [c, 0.02, d], [c, 0.135, d], 0.005, color, { stuff: 'metall' }); }
    draht(g, [[-0.05, 0.15, 0], [-0.055, 0.22, 0], [0, 0.272, 0], [0.055, 0.22, 0], [0.05, 0.15, 0]], 0.005, C.eisenDunkel, 5);
  }, s);
}
/** Wiederholbares Streuen, 0…1 */
export const scatter = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Glasscheibe; y ist die Mitte. */
export const pane = (g: Geo, w: number, h: number, x: number, y: number, z: number, o?: Opt): void =>
  void g.add(new THREE.PlaneGeometry(w, h).toNonIndexed(), x, y, z, 1, 1, 1, 0xdff0ee, { snow: 0, ...o });

/** Rahmen und Sprossen einer Öffnung */
export function sash(g: Geo, x0: number, x1: number, y0: number, y1: number, nx: number, ny: number, z: number, color: number = C.rahmen, t = 0.09): void {
  const w = x1 - x0, h = y1 - y0, xm = (x0 + x1) / 2;
  for (const x of [x0 + t / 2, x1 - t / 2]) g.box(t, h, 0.1, x, y0, z, color);
  for (const y of [y0, y1 - t]) g.box(w - t * 2, t, 0.1, xm, y, z, color);
  for (let i = 1; i < nx; i++) g.box(t * 0.62, h - t * 2, 0.07, x0 + (w * i) / nx, y0 + t, z, color);
  for (let i = 1; i < ny; i++) g.box(w - t * 2, t * 0.62, 0.062, xm, y0 + (h * i) / ny - t * 0.3, z, color);
}

/* ----------------------------------------------------------------- Möbel */
/** Bank, Sitzfläche 0,3 über dem Boden wie überall am Tisch. Lehne bei −z. */
export function bench(g: Geo, w: number, x: number, y: number, z: number, ry: number, color: number = C.holz, iron: number = C.eisenDunkel): void {
  g.at(x, y, z, ry, () => {
    for (const k of [-0.11, 0.02, 0.15]) g.box(w, 0.045, 0.115, 0, 0.255, k, color);
    for (const [k, q] of [[0.44, -0.2], [0.58, -0.225]] as const) g.box(w, 0.1, 0.035, 0, k, q, color, { rx: -0.14 });
    for (const s of [-w / 2 + 0.12, w / 2 - 0.12]) {
      g.box(0.05, 0.255, 0.05, s, 0, 0.15, iron);
      g.beam([s, 0, -0.17], [s, 0.68, -0.24], 0.026, iron);
      g.box(0.05, 0.035, 0.34, s, 0.22, -0.01, iron);
      g.beam([s, 0.45, -0.18], [s, 0.45, 0.14], 0.02, iron);
      g.beam([s, 0.25, 0.14], [s, 0.45, 0.14], 0.02, iron);
    }
  });
}
export const LEDER = [0x8a4a2c, 0x35506b, 0xb23a34, 0x3f6a4d, 0xc99a3a, 0x6b4a6e, 0x4a3426, 0x9aa7ad] as const;
/** Koffer mit Griff und Aufkleber. `plain` lässt Ecken und Schlösser weg, für Regale. */
export function suitcase(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, i: number, ry = 0, lying = false, plain = false): void {
  const c = LEDER[i % LEDER.length]!, trim = i % 3 ? 0xd9b87c : 0x2a2220;
  g.at(x, y, z, ry, () => {
    const o: Opt = lying ? { rx: -Math.PI / 2 } : {};
    const at = (px: number, py: number, pz: number): V3 => (lying ? [px, d / 2 + pz, h / 2 - py] : [px, py, pz]);
    const b = (bw: number, bh: number, bd: number, px: number, py: number, pz: number, color: number) => {
      const [ax, ay, az] = at(px, py + bh / 2, pz);
      g.box(bw, bh, bd, ax, ay - bh / 2, az, color, o);
    };
    b(w, h, d, 0, 0, 0, c);
    for (const s of [-1, 1]) {
      b(0.045, h + 0.016, d + 0.016, s * w * 0.29, -0.008, 0, trim);
      if (plain) continue;
      b(0.05, 0.05, 0.02, s * w * 0.29, h * 0.62, d / 2 + 0.014, C.messing);
      for (const q of [0, 1]) b(0.07, 0.07, d + 0.02, s * (w / 2 - 0.027), q ? h - 0.062 : -0.008, 0, trim);
    }
    for (const s of [-1, 1]) b(0.025, 0.05, 0.03, s * 0.07, h, 0, trim);
    b(0.165, 0.025, 0.035, 0, h + 0.05, 0, trim);
    const [sx, sy, sz] = at(w * (i % 2 ? 0.04 : -0.06), h * 0.3, d / 2 + 0.006);
    g.box(w * 0.26, h * 0.26, 0.012, sx, sy, sz, [0xf0b93a, 0x3f78b8, 0xf4efe4, 0xef9fb0, 0x3f9a62][i % 5]!, o);
  });
}
/** Kugelleuchte an der Stange; y ist die Mitte der Kugel. */
export function globe(g: Geo, x: number, y: number, z: number, top: number, r = 0.14, glow = 3.6): void {
  g.beam([x, y + r, z], [x, top, z], 0.018, C.messing);
  g.cyl(r * 0.45, r * 0.7, 0.07, x, y + r * 0.8, z, C.messing, {}, 8);
  g.ball(r, x, y, z, C.birne, { glow }, 9);
}
/** Zifferblatt, Blick nach +z, Mitte im Ursprung von `at` */
export function dial(g: Geo, r: number, rim: number, fine: boolean, face = 0xf7edd4): void {
  g.cyl(r, r, 0.08, 0, -0.04, 0, face, { rx: Math.PI / 2, glow: 0.6 }, 24);
  g.torus(r, r * 0.09, 0, 0, 0.03, rim);
  if (!fine) return;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, l = r * (i % 3 ? 0.14 : 0.24);
    mark(g, r * (i % 3 ? 0.05 : 0.09), l, Math.sin(a) * r * 0.76, Math.cos(a) * r * 0.76, 0.048, 0x2a2018, { rz: -a });
  }
}
export const hand = (r: number, minute: boolean): Draw => dry((g) => {
  g.box(r * (minute ? 0.075 : 0.115), r * (minute ? 0.84 : 0.6), 0.018, 0, -r * 0.13, 0, 0x1d1510);
  if (minute) g.cyl(r * 0.09, r * 0.09, 0.03, 0, -0.015, 0, C.messing, { rx: Math.PI / 2 }, 9);
});
/** Zeiger für die Weltstunde */
export const hands = (hour: number): readonly [h: { rz: number }, m: { rz: number }] => [{ rz: (-hour / 12) * TAU }, { rz: -(hour % 1) * TAU }];
