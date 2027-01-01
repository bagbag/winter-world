import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { WARE, type V3, type WindowSpot } from '../../model.ts';

/* Baukasten der Mühlen: Drehkörper mit Ausschnitt, Papierbogen, Garn, Mehlsack. */

export const C = {
  mehl: WARE.mehl, rot: WARE.band, holz: 0xb9854f, holzHell: 0xd9b27c, holzDunkel: 0x6b452b, nuss: 0x8a4a2a, stein: 0x9c968e, steinHell: 0xbdb7ac,
  messing: 0xd8a441, eisen: 0x3a4248, stahl: 0xb4bec5, creme: 0xf1e4c8, tinte: 0x3b2f2a, petrol: 0x2f6b72, petrolHell: 0x4f8f93, senf: 0xdca23a, heide: 0x7b5a90, garnrot: 0xb5362e, rosa: 0xd98a86, seil: 0xcdb084, warm: 0xffc47a,
} as const;
/** Trocken: hier bleibt kein Schnee liegen. */
export const DRY: Opt = { snow: 0 };
export const TAU = Math.PI * 2;

export type P2 = readonly [r: number, y: number];
type N3 = readonly [number, number, number];

/** Sammelt Dreiecke eines freien Körpers; Farbe je Ecke ist eine Tönung der Grundfarbe oder eine eigene Farbe. */
class Soup {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private k = new THREE.Color();
  tri(a: V3, b: V3, c: V3, na: N3, nb: N3, nc: N3, ta: number, tb: number, tc: number, color?: number | readonly [number, number, number]): void {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    if (color === undefined) return void this.c.push(ta, ta, ta, tb, tb, tb, tc, tc, tc);
    for (let i = 0; i < 3; i++) {
      const { r, g, b: bl } = this.k.set(typeof color === 'number' ? color : color[i]!), t = i === 0 ? ta : i === 1 ? tb : tc;
      this.c.push(r * t, g * t, bl * t);
    }
  }
  /** Ebenes Viereck, das nach `to` schaut; die Reihenfolge der Ecken läuft rundum. */
  flat(q: readonly [V3, V3, V3, V3], to: N3): void {
    const [a, b, c, d] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const m = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const ok = m[0]! * to[0] + m[1]! * to[1] + m[2]! * to[2] > 0;
    if (ok) { this.tri(a, b, c, to, to, to, 1, 1, 1); this.tri(a, c, d, to, to, to, 1, 1, 1); }
    else { this.tri(a, c, b, to, to, to, 1, 1, 1); this.tri(a, d, c, to, to, to, 1, 1, 1); }
  }
  into(g: Geo, color: number, o: Opt = {}, x = 0, y = 0, z = 0): void {
    if (!this.p.length) return;
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.add(b, x, y, z, 1, 1, 1, color, o);
  }
}
const unit = (x: number, y: number, z: number): N3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a: N3, b: N3): N3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export type TurnOpt = Opt & { seg?: number; soft?: boolean; /** Winkelbereich, 0 zeigt nach +z, positiv nach +x */ from?: number; to?: number; tint?: (ring: number, seg: number) => number };
/** Drehkörper. Profil von unten nach oben: Schauseite außen; von oben nach unten: innen. */
export function turn(g: Geo, prof: readonly P2[], x: number, y: number, z: number, color: number, o: TurnOpt = {}): void {
  const seg = o.seg ?? 20, a0 = o.from ?? 0, a1 = o.to ?? TAU, n = prof.length - 1, s = new Soup();
  const flat = Array.from({ length: n }, (_, i) => {
    const dr = prof[i + 1]![0] - prof[i]![0], dy = prof[i + 1]![1] - prof[i]![1], l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l] as const;
  });
  const nor = (i: number, e: 0 | 1): readonly [number, number] => {
    if (!o.soft) return flat[i]!;
    const a = flat[Math.max(0, i + e - 1)]!, b = flat[Math.min(n - 1, i + e)]!, l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
    const v = (e: 0 | 1, d: 0 | 1): [V3, N3] => {
      const a = a0 + ((k + d) / seg) * (a1 - a0), [r, h] = prof[i + e]!, m = nor(i, e);
      return [[Math.sin(a) * r, h, Math.cos(a) * r], [Math.sin(a) * m[0], m[1], Math.cos(a) * m[0]]];
    };
    const p = v(0, 0), q = v(0, 1), r = v(1, 1), t = v(1, 0), c = o.tint?.(i, k) ?? 1;
    if (prof[i]![0] > 0) s.tri(p[0], q[0], r[0], p[1], q[1], r[1], c, c, c);
    if (prof[i + 1]![0] > 0) s.tri(p[0], r[0], t[0], p[1], r[1], t[1], c, c, c);
  }
  s.into(g, color, o, x, y, z);
}
/** Innenhaut zu `shell`, gehört in den Raum. */
export const lining = (g: Geo, prof: readonly P2[], thick: number, open: number, color: number, o: TurnOpt = {}): void =>
  turn(g, prof.map(([r, y]) => [r - thick, y] as const).reverse(), 0, 0, 0, color, { seg: 20, soft: true, stuff: 'putz', ...o, from: open, to: TAU - open });
/** Wand als Drehkörper mit offener Front: Außenhaut und die beiden Schnittflächen. `open` ist der halbe Öffnungswinkel. */
export function shell(g: Geo, prof: readonly P2[], thick: number, open: number, colors: { out: number; cut: number }, o: TurnOpt = {}): void {
  const from = open, to = TAU - open, inner = prof.map(([r, y]) => [r - thick, y] as const);
  turn(g, prof, 0, 0, 0, colors.out, { ...o, from, to });
  const s = new Soup();
  for (const [a, side] of [[from, -1], [to, 1]] as const) for (let i = 0; i < prof.length - 1; i++) {
    const at = ([r, y]: P2): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    s.flat([at(prof[i]!), at(inner[i]!), at(inner[i + 1]!), at(prof[i + 1]!)], [side * Math.cos(a), 0, -side * Math.sin(a)]);
  }
  s.into(g, colors.cut, DRY);
}
/** Waagrechte Scheibe; `down` zeigt sie von unten. */
export const disc = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: TurnOpt & { down?: boolean; inner?: number } = {}): void =>
  turn(g, o.down ? [[o.inner ?? 0, 0], [r, 0]] : [[r, 0], [o.inner ?? 0, 0]], x, y, z, color, o);

/** Biegsame Fläche über (u, v) in 0…1. Vorderseite ist u × v. `paint` färbt jede Masche eigen, `back` gibt der Rückseite eine Farbe. */
export function sheet(g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, front: number, o: Opt & { back?: number; paint?: (i: number, j: number) => number } = {}): void {
  const P: V3[] = [], N: N3[] = [], w = nu + 1, e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
    P.push(at(u, v));
    // Entartete Ränder (alle Punkte gleich) bekommen die Richtung knapp daneben.
    const un = Math.min(0.97, Math.max(0.03, u)), vn = Math.min(0.97, Math.max(0.03, v));
    const d = (a: V3, b: V3): N3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let m = cross(d(at(u0, v), at(u1, v)), d(at(u, v0), at(u, v1)));
    if (Math.hypot(...m) < 1e-9) m = cross(d(at(un - e, vn), at(un + e, vn)), d(at(un, vn - e), at(un, vn + e)));
    N.push(unit(...m));
  }
  const s = new Soup(), b = new Soup(), neg = (q: N3): N3 => [-q[0], -q[1], -q[2]];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i], c = o.paint?.(i, j);
    for (const [x, y, z] of [[q[0]!, q[1]!, q[2]!], [q[0]!, q[2]!, q[3]!]] as const) {
      s.tri(P[x]!, P[y]!, P[z]!, N[x]!, N[y]!, N[z]!, 1, 1, 1, c);
      if (o.back !== undefined) b.tri(P[x]!, P[z]!, P[y]!, neg(N[x]!), neg(N[z]!), neg(N[y]!), 1, 1, 1);
    }
  }
  s.into(g, o.paint ? 0xffffff : front, o);
  if (o.back !== undefined) b.into(g, o.back, o);
}

/** Runder Strang durch Punkte. `ply` zeichnet die Drehung des Garns als helle und dunkle Schrägen. */
export function tube(g: Geo, pts: readonly V3[], r: number, color: number, o: Opt & { sides?: number; ply?: number; closed?: boolean } = {}): void {
  const n = pts.length, sides = o.sides ?? 5, s = new Soup();
  const ring = pts.map((p, i) => {
    const a = pts[o.closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!, b = pts[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const t = unit(b[0] - a[0], b[1] - a[1], b[2] - a[2]), side = unit(...cross(t, Math.abs(t[1]) > 0.93 ? [0, 0, 1] : [0, 1, 0])), up = cross(side, t);
    return Array.from({ length: sides }, (_, k) => {
      const c = Math.cos((k / sides) * TAU), q = Math.sin((k / sides) * TAU), m: N3 = [side[0] * c + up[0] * q, side[1] * c + up[1] * q, side[2] * c + up[2] * q];
      return [[p[0] + m[0] * r, p[1] + m[1] * r, p[2] + m[2] * r] as V3, m] as const;
    });
  });
  for (let i = 0; i < n - (o.closed ? 0 : 1); i++) for (let k = 0; k < sides; k++) {
    const A = ring[i]!, B = ring[(i + 1) % n]!, l = (k + 1) % sides, c = o.ply && (i + k) % 2 ? 1 - o.ply : 1;
    s.tri(A[k]![0], B[l]![0], A[l]![0], A[k]![1], B[l]![1], A[l]![1], c, c, c);
    s.tri(A[k]![0], B[k]![0], B[l]![0], A[k]![1], B[k]![1], B[l]![1], c, c, c);
  }
  s.into(g, color, o);
}
/** Nur die sichtbare Hälfte eines Strangs, der auf einer Fläche liegt: Punkt und Lot je Stelle. */
export function strand(g: Geo, pts: readonly (readonly [p: V3, up: N3])[], r: number, color: number, o: Opt & { ply?: number; shade?: number; /** Tiefe der linken und rechten Kante in Strangradien */ low?: readonly [number, number] } = {}): void {
  const s = new Soup(), [l0, l1] = o.low ?? [-0.15, -0.15], k = o.shade ?? 1, ply = o.ply ?? 0;
  const rows = pts.map(([p, up], i) => {
    const a = pts[Math.max(0, i - 1)]![0], b = pts[Math.min(pts.length - 1, i + 1)]![0], t = unit(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = cross(t, up);
    const mix = (c: number, d: number): N3 => unit(q[0] * c + up[0] * d, q[1] * c + up[1] * d, q[2] * c + up[2] * d);
    const pt = (c: number, d: number): V3 => [p[0] + (q[0] * c + up[0] * d) * r, p[1] + (q[1] * c + up[1] * d) * r, p[2] + (q[2] * c + up[2] * d) * r];
    return [[pt(-1, l0), mix(-0.9, 0.45)], [pt(0, 0.8), up], [pt(1, l1), mix(0.9, 0.45)]] as const;
  });
  for (let i = 0; i < rows.length - 1; i++) for (const e of [0, 1] as const) {
    const [a, na] = rows[i]![e], [b, nb] = rows[i]![e + 1]!, [c, nc] = rows[i + 1]![e + 1]!, [d, nd] = rows[i + 1]![e];
    const l = k * ((i + e) % 2 ? 1 - ply : 1);
    s.tri(a, b, c, na, nb, nc, l, l, l);
    s.tri(a, c, d, na, nc, nd, l, l, l);
  }
  s.into(g, color, o);
}
/** Eine Hälfte einer Masche: kurzer Strang auf einer Fläche in Richtung `along`. Zwei davon bilden ein V. */
export function stitch(g: Geo, p: V3, along: readonly [x: number, z: number], l: number, r: number, color: number, o: Opt = {}): void {
  const up = [0, 1, 0] as const, q = (t: number, h: number): V3 => [p[0] + along[0] * l * t, p[1] + h, p[2] + along[1] * l * t];
  strand(g, [[q(-0.5, -r * 0.5), up], [q(0, 0), up], [q(0.5, -r * 0.5), up]], r, color, o);
}
export const sag = (a: V3, b: V3, drop: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
export const circle = (n: number, r: number, from = 0): [x: number, z: number, a: number][] => Array.from({ length: n }, (_, i) => {
  const a = from + (i / n) * TAU;
  return [Math.sin(a) * r, Math.cos(a) * r, a];
});
export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/* ------------------------------------------------------- Papier-Windrad */
export type Rad = { /** Halbmesser der Blätter */ r: number; blades: number; /** Farbe je Feld der Schauseite: `i` 0…7 quer zum Blatt, `j` 0…5 von der Nabe nach außen */ front: (i: number, j: number) => number; back: number; knopf: number; kopf: number };
/** Papierbogen, eingeschnitten, jede zweite Ecke zur Nabe gebogen und mit einer Stecknadel festgesteckt. Dreht um z, Wind kommt von +z. */
export function pinwheel(g: Geo, o: Rad): void {
  const { r, blades: n } = o, w = TAU / n, h = r * 0.2, bulge = r * (n > 5 ? 0.3 : 0.24);
  for (let b = 0; b < n; b++) {
    const a = b * w, A = [Math.cos(a) * r, Math.sin(a) * r], m = a + w * 0.62, k = r * (n > 5 ? 0.98 : 0.9), B = [Math.cos(m) * k, Math.sin(m) * k], f = [Math.cos(a + w), Math.sin(a + w)];
    // t läuft vom geraden Schnitt zur umgebogenen Ecke, s von der Nabe zum Rand.
    const at = (s: number, t: number): V3 => {
      const e = 1 - t, c = 2 * e * t, d = t * t, lift = Math.sin(s * Math.PI) * d;
      return [s * (e * e * A[0]! + c * B[0]!) + f[0]! * bulge * lift, s * (e * e * A[1]! + c * B[1]!) + f[1]! * bulge * lift, s * (d * h + c * h * 0.42) + lift * h * 0.35];
    };
    sheet(g, 6, 8, at, 0xffffff, { snow: 0, glow: 0.2, paint: (j, i) => o.front(i, j), back: o.back });
  }
  // Mantelknopf als Nabe, Stecknadelkopf davor
  const kr = r * 0.13, front: P2[] = [[kr, 0], [kr * 1.05, 0.05], [kr * 0.9, 0.11], [kr * 0.62, 0.07], [0, 0.07]];
  turn(g, front, 0, 0, h + 0.02, o.knopf, { rx: Math.PI / 2, seg: 14, snow: 0 });
  g.ball(kr * 0.5, 0, 0, h + 0.2, o.kopf, DRY, 10);
  g.cyl(0.07, 0.07, h + 0.3, 0, -(h + 0.3) / 2, h / 2 - 0.05, C.stahl, { rx: Math.PI / 2, snow: 0 }, 6);
}

/* -------------------------------------------------------------- Mehlsack */
/** Stehender Sack mit rotem Band, 1,05 hoch */
export function sackUp(g: Geo, x: number, y: number, z: number, ry = 0, k = 1, near = false, o: Opt = { snow: 0.4 }): void {
  g.at(x, y, z, ry, () => {
    turn(g, [[0.3, 0], [0.38, 0.1], [0.4, 0.34], [0.35, 0.6], [0.13, 0.78], [0.21, 0.96], [0, 0.9]], 0, 0, 0, C.mehl, { seg: 9, soft: true, sz: 0.86, stuff: 'stoff', ...o });
    if (!near) return;
    turn(g, [[0.15, 0.74], [0.17, 0.78], [0.15, 0.82]], 0, 0, 0, C.rot, { seg: 9, soft: true, sz: 0.86, snow: 0 });
    g.beam([0.08, 0.78, 0.12], [0.2, 0.62, 0.3], 0.02, C.rot, DRY);
    g.beam([0.05, 0.78, 0.12], [0.02, 0.6, 0.34], 0.02, C.rot, DRY);
  }, k);
}
/** Liegender Sack wie auf dem Mehlkahn: 1 lang, 0,45 hoch */
export function sackDown(g: Geo, x: number, y: number, z: number, ry = 0, near = false, o: Opt = { snow: 0.4 }): void {
  g.at(x, y, z, ry, () => {
    sheet(g, 9, 5, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, q = Math.max(0, Math.cos(b)) ** 0.5, c = Math.cos(a), s = Math.sin(a);
      return [Math.sign(c) * Math.abs(c) ** 0.55 * 0.5 * q, 0.22 + Math.sin(b) * 0.22, -Math.sign(s) * Math.abs(s) ** 0.55 * 0.31 * q];
    }, C.mehl, { stuff: 'stoff', ...o });
    for (const s of [-1, 1]) for (const e of near ? [-0.2, 0.2] : []) g.cone(0.09, 0.16, s * 0.52, 0.14, e, C.mehl, { rz: s * 1.1, ...o }, 5);
    if (near) g.box(0.5, 0.012, 0.1, 0, 0.436, 0, WARE.papier, DRY);
  });
}
/** Laterne zum Hängen oder Stellen, 0,62 hoch. Leuchtet mit dem Stromnetz, `always` mit eigener Flamme. */
export function lantern(g: Geo, x: number, y: number, z: number, near: boolean, always = false): void {
  if (!near) {
    g.cyl(0.17, 0.17, 0.3, x, y + 0.08, z, 0xffcf8a, always ? { snow: 0, glow: -3.4 } : { snow: 0, glow: 3.4, stuff: 'birne' }, 6);
    g.cyl(0.05, 0.25, 0.16, x, y + 0.38, z, C.eisen, { snow: 0.6 }, 6);
    g.cyl(0.21, 0.21, 0.08, x, y, z, C.eisen, DRY, 6);
    return;
  }
  for (const [dx, dz] of circle(4, 0.19, TAU / 8)) g.cyl(0.016, 0.016, 0.3, x + dx, y + 0.08, z + dz, C.eisen, DRY, 4);
  g.torus(0.07, 0.016, x, y + 0.59, z, C.eisen, DRY);
}
/** Mehlstaub: flacher Fleck, der zum Rand in die Farbe des Bodens ausläuft; `floor` fehlt auf Schnee */
export function dust(g: Geo, r: number, x: number, y: number, z: number, o: Opt & { seed?: number; floor?: number } = {}): void {
  const s = o.seed ?? 1, n = 13, w = (i: number) => r * (0.78 + 0.22 * Math.sin(i * 2.3 + s * 5.1) * Math.cos(i * 1.1 + s));
  const p = Array.from({ length: n }, (_, i): V3 => [Math.sin((i / n) * TAU) * w(i), 0, Math.cos((i / n) * TAU) * w(i)]), q = new Soup(), up: N3 = [0, 1, 0];
  const half = ([a, , c]: V3): V3 => [a * 0.55, 0.012, c * 0.55], rim = o.floor ?? 0xe6edf6;
  for (let i = 0; i < n; i++) {
    const a = p[i]!, b = p[(i + 1) % n]!;
    q.tri([0, 0.02, 0], half(a), half(b), up, up, up, 1, 1, 1, C.mehl);
    q.tri(half(a), a, b, up, up, up, 1, 1, 1, [C.mehl, rim, rim]);
    q.tri(half(a), b, half(b), up, up, up, 1, 1, 1, [C.mehl, rim, C.mehl]);
  }
  q.into(g, 0xffffff, { snow: 0, ...o }, x, y, z);
}
/** Mühlstein mit Mahlfurchen auf der Oberseite */
export function stone(g: Geo, r: number, h: number, y: number, near: boolean, hole = 0.2): void {
  if (!near) {
    turn(g, [[r, 0], [r, h - 0.05], [r - 0.05, h], [hole, h], [hole, h - 0.15]], 0, y, 0, C.steinHell, { seg: 20, snow: 0, stuff: 'stein' });
    return;
  }
  for (const [x, z, a] of circle(12, (r + hole) / 2)) g.box(0.05, 0.02, r - hole - 0.14, x, y + h - 0.004, z, C.stein, { ry: a + 0.35, snow: 0 });
  turn(g, [[r + 0.02, h * 0.3], [r + 0.02, h * 0.48]], 0, y, 0, C.eisen, { seg: 20, snow: 0, stuff: 'metall' });
}
/** Stirnrad mit Holzzähnen, liegt in der xz-Ebene */
export function cog(g: Geo, r: number, n: number, h: number, x: number, y: number, z: number, color: number, o: Opt = { snow: 0, stuff: 'holz' }): void {
  turn(g, [[0, 0], [r, 0], [r, h], [0, h]], x, y, z, color, { seg: 16, ...o });
  for (const [dx, dz, a] of circle(n, r + 0.06)) g.box(0.1, h * 0.8, 0.16, x + dx, y + h * 0.1, z + dz, C.holzHell, { ry: a, ...o });
}
