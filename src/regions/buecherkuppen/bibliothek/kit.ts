import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Rng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Pose, V3, WindowSpot } from '../../model.ts';

/** Papierhandwerk des Areals: gebogene Platten, Bücher, Falten, Bleistifte, flache Zeichen. */

export const C = {
  deckel: 0x8f2f38, deckelTief: 0x6b222b, gold: 0xe0b04a, seite: 0xf3e7cb, seiteTief: 0xd9c6a0, tinte: 0x2d3a4e, rotstift: 0xc8302a,
  heft: 0x3f78b8, heftTief: 0x2f5b8d, holz: 0x9a6638, holzTief: 0x5f3c25, holzHell: 0xc9955a, dunkel: 0x1d1715, messing: 0xd8a543, eisen: 0x3a4047, stein: 0x8a837a, warm: 0xffbf73, schnee: 0xe6edf6, lineal: 0xf0c84a, gummi: 0xc96a5a, leseglas: 0x3f9a62,
} as const;
export const EINBAND = [0x8c3a38, 0x35557a, 0xb98a3a, 0x3c6b52, 0x6d5580, 0x9a5a34, 0x4a6f78, 0x7a2f44, 0xc7b48c, 0x4c4f63] as const;
export const DRY: Opt = { snow: 0 };
/** Werkstoffe für drinnen */
export const HOLZ: Opt = { snow: 0, stuff: 'holz' }, METALL: Opt = { snow: 0, stuff: 'metall' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, STEIN: Opt = { snow: 0, stuff: 'stein' };

export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

const Q = new THREE.Quaternion(), E = new THREE.Euler();
/** Erst neigen und rollen, dann drehen; umgerechnet in die Reihenfolge von `setPose` */
export function blick(ry: number, rx: number, rz = 0): Pose {
  E.setFromQuaternion(Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), 'XYZ');
  return { rx: E.x, ry: E.y, rz: E.z };
}

export type P2 = readonly [number, number];
type Tri = readonly [V3, V3, V3];
/** Dreiecke mit eigenen Eckfarben (Helligkeit 0…1) und flachen Normalen */
function solid(tris: readonly Tri[], nor?: readonly Tri[]): THREE.BufferGeometry {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  if (nor) b.setAttribute('normal', new THREE.Float32BufferAttribute(nor.flat(2), 3));
  else b.computeVertexNormals();
  return b;
}
/** Setzt eine eigene Geometrie ab und gibt sie frei; `Geo` kopiert die Ecken. */
const put = (g: Geo, b: THREE.BufferGeometry, color: number, o?: Opt): void => {
  g.add(b, 0, 0, 0, 1, 1, 1, color, o);
  b.dispose();
};

/** Gebogene Platte: Querschnitt zwischen Unter- und Oberlinie in xy (x steigend), gezogen von z0 bis z1. */
export function bogen(g: Geo, unten: readonly P2[], oben: readonly P2[], z0: number, z1: number, color: number, o?: Opt): void {
  const t: Tri[] = [], n: Tri[] = [], N = oben.length;
  const normals = (l: readonly P2[], s: number): V3[] => l.map((_, i) => {
    const a = l[Math.max(0, i - 1)]!, b = l[Math.min(N - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], k = Math.hypot(dx, dy) || 1;
    return [(-dy / k) * s, (dx / k) * s, 0];
  });
  const quad = (a: V3, b: V3, c: V3, d: V3, na: V3, nb: V3 = na, nc: V3 = na, nd: V3 = na) => {
    t.push([a, b, c], [a, c, d]);
    n.push([na, nb, nc], [na, nc, nd]);
  };
  const no = normals(oben, 1), nu = normals(unten, -1);
  for (let i = 0; i < N - 1; i++) {
    const [ax, ay] = oben[i]!, [bx, by] = oben[i + 1]!, [cx, cy] = unten[i]!, [dx, dy] = unten[i + 1]!;
    quad([ax, ay, z1], [bx, by, z1], [bx, by, z0], [ax, ay, z0], no[i]!, no[i + 1]!, no[i + 1]!, no[i]!);
    quad([cx, cy, z0], [dx, dy, z0], [dx, dy, z1], [cx, cy, z1], nu[i]!, nu[i + 1]!, nu[i + 1]!, nu[i]!);
    quad([cx, cy, z1], [dx, dy, z1], [bx, by, z1], [ax, ay, z1], [0, 0, 1]);
    quad([ax, ay, z0], [bx, by, z0], [dx, dy, z0], [cx, cy, z0], [0, 0, -1]);
  }
  for (const [i, s] of [[0, -1], [N - 1, 1]] as const) {
    const [ux, uy] = unten[i]!, [ox, oy] = oben[i]!, l = Math.hypot(ox - ux, oy - uy) || 1, m: V3 = [((oy - uy) / l) * s, (-(ox - ux) / l) * s, 0];
    if (s > 0) quad([ux, uy, z1], [ux, uy, z0], [ox, oy, z0], [ox, oy, z1], m);
    else quad([ux, uy, z0], [ux, uy, z1], [ox, oy, z1], [ox, oy, z0], m);
  }
  put(g, solid(t, n), color, o);
}
/** Platte mit freiem Umriss (gegen den Uhrzeigersinn), Dicke nach +z */
export function platte(g: Geo, p: readonly P2[], z: number, dick: number, color: number, o?: Opt): void {
  const e = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: dick, bevelEnabled: false, curveSegments: 1 }), b = e.index ? e.toNonIndexed() : e;
  g.add(b, 0, 0, z, 1, 1, 1, color, o);
  b.dispose();
}
/** Gefaltetes Papier aus Dreiecken, von beiden Seiten sichtbar */
export function falten(g: Geo, tris: readonly (readonly [V3, V3, V3, number?])[], color: number, o?: Opt): void {
  const byTint = new Map<number, Tri[]>();
  for (const [a, b, c, tint] of tris) {
    const k = tint ?? color, l = byTint.get(k) ?? [];
    l.push([a, b, c], [a, c, b]);
    byTint.set(k, l);
  }
  for (const [k, l] of byTint) put(g, solid(l), k, { snow: 0, ...o });
}

/** Flache Zeichen auf einer Fläche. `flaeche` liefert zu (u, v) den Punkt knapp über dem Grund, u × v zeigt nach außen. */
export type Flaeche = (u: number, v: number) => V3;
export function strich(g: Geo, f: Flaeche, a: P2, b: P2, w: number, color: number, o?: Opt, teile = 1): void {
  const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1, nu = (-dv / l) * (w / 2), nv = (du / l) * (w / 2), t: Tri[] = [];
  const at = (k: number, s: number): V3 => f(a[0] + du * k + nu * s, a[1] + dv * k + nv * s);
  for (let i = 0; i < teile; i++) {
    const p = i / teile, q = (i + 1) / teile;
    t.push([at(p, -1), at(q, -1), at(q, 1)], [at(p, -1), at(q, 1), at(p, 1)]);
  }
  put(g, solid(t), color, { snow: 0, ...o });
}
/** Das Fußnotenzeichen */
export function sternchen(g: Geo, f: Flaeche, u: number, v: number, r: number, w: number, color: number, o?: Opt, teile = 1): void {
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3, c = Math.cos(a) * r, s = Math.sin(a) * r;
    strich(g, f, [u - c, v - s], [u + c, v + s], w, color, o, teile);
  }
}

/** Liegendes oder stehendes Buch: Breite x, Dicke y, Tiefe z; Rücken nach +z. y ist die Unterkante. */
export function buch(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Opt & { gold?: boolean } = {}): void {
  const t = Math.min(0.12, h * 0.16), e = Math.min(0.14, w * 0.04);
  g.at(x, y, z, o.ry ?? 0, () => {
    const q: Opt = { ...o, ry: 0 };
    g.box(w, t, d, 0, 0, 0, color, q);
    g.box(w - e * 2, h - t * 2, d - e * 1.6, 0, t, -e * 0.2, C.seite, { ...q, snow: 0 });
    g.box(w, t, d, 0, h - t, 0, color, q);
    g.box(w, h - t, t, 0, t / 2, d / 2 - t / 2 + 0.004, color, { ...q, snow: 0 });
    if (o.gold) for (const s of [-1, 1]) g.box(w * 0.035, h * 0.98, 0.02, s * w * 0.36, h * 0.01, d / 2 + 0.004, C.gold, { ...q, snow: 0 });
  });
}
let vornOffen: THREE.BufferGeometry | undefined;
/** Quader ohne Boden und Rückseite: Im Regal stehen über tausend Bücher. */
const imRegal = (): THREE.BufferGeometry => {
  if (!vornOffen) {
    const b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), k = [0, 1, 2, 4].flatMap((f) => Array.from({ length: 6 }, (_, i) => f * 6 + i));
    vornOffen = new THREE.BufferGeometry();
    for (const n of ['position', 'normal'] as const) { const a = b.getAttribute(n); vornOffen.setAttribute(n, new THREE.Float32BufferAttribute(k.flatMap((i) => [a.getX(i), a.getY(i), a.getZ(i)]), 3)); }
  }
  return vornOffen;
};
/** Ein Buch oder ein ganzer Block Bücher im Regal, ohne die Seiten, die niemand sieht; y ist die Unterkante. */
export const ruecken = (g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number): void => void g.add(imRegal(), x, y + h / 2, z, w, h, d, color, DRY);
let streifen: THREE.BufferGeometry | undefined;
/** Goldstreifen auf Buchrücken, nur von vorn zu sehen */
const goldband = (g: Geo, x: number, y: number, z: number, w: number): void => void g.add((streifen ??= new THREE.PlaneGeometry(1, 1).toNonIndexed()), x, y, z, w, 0.02, 1, C.gold, DRY);
/**
 * Reihe winziger Bücher von x0 bis x1, Rücken nach +z: Einzelbände, mehrbändige Werke in einem Einband, Lücken, liegende Stapel
 * und Bände, die sich anlehnen. `breit` streckt die Rücken, wo man ohnehin keinen Titel mehr läse.
 */
export function reihe(g: Geo, r: Rng, x0: number, x1: number, y: number, z: number, hoch: number, tief = 0.26, voll = 0.93, zier = 0.25, breit = 1): void {
  for (let x = x0; x < x1 - 0.05;) {
    if (r() > voll) {
      const n = 2 + r.int(3), b = Math.min(0.34, x1 - x);
      if (b > 0.25) for (let i = 0; i < n; i++) g.box(b * r.range(0.8, 0.96), 0.055, tief * 0.9, x + b / 2, y + i * 0.056, z, r.pick(EINBAND), { snow: 0, ry: r.range(-0.12, 0.12) });
      x += Math.max(b, 0.1) + 0.03;
      continue;
    }
    const w = r.range(0.055, 0.13) * breit, h = hoch * r.range(0.68, 0.96), c = r.pick(EINBAND), n = Math.min(r() < 0.2 ? 3 + r.int(5) : 1, Math.floor((x1 - x) / w));
    if (n < 1) break;
    const von = x, vorn = z + tief / 2 + 0.024;
    for (let i = 0; i < n; i++, x += w) ruecken(g, w * 0.93, h, tief, x + w / 2, y, n > 1 ? z + 0.01 : z + r.range(-0.02, 0.02), c);
    // Mehrbändiges trägt ein durchgehendes Band, das hält auch im Bild zusammen.
    if (n > 1) for (const q of [0.2, 0.78]) goldband(g, (von + x) / 2, y + h * q, vorn - 0.01, x - von - w * 0.1);
    else if (r() < zier) goldband(g, x - w / 2, y + h * 0.75, vorn, w * 0.9);
    // Der Letzte einer Gruppe lehnt sich an.
    if (r() < 0.06 && x + 0.24 < x1) { g.box(w * 0.9, h * 0.94, tief * 0.95, x + 0.1, y + 0.012, z, r.pick(EINBAND), { snow: 0, rz: 0.24 }); x += 0.24; }
  }
}
/** Offenes Buch, Falz entlang z, liegt bei y */
export function offen(g: Geo, x: number, y: number, z: number, w: number, d: number, ry: number, color: number, rx = 0): void {
  g.at(x, y, z, ry, () => {
    g.box(w * 1.04, 0.02, d * 1.05, 0, 0, 0, color, { snow: 0, rx });
    for (const s of [-1, 1]) {
      g.box(w * 0.5, 0.035, d, s * w * 0.25, 0.03, 0, C.seite, { snow: 0, rx, rz: s * 0.09 });
      for (let i = 0; i < 4; i++) g.box(w * 0.34, 0.006, 0.014, s * w * 0.26, 0.07 + (i - 1.5) * d * 0.16 * Math.sin(rx) * -1, (i - 1.5) * d * 0.16 * Math.cos(rx), C.tinte, { snow: 0, rx, rz: s * 0.09 });
    }
  });
}
/** Stapel krummer Bücher */
export function stapel(g: Geo, r: Rng, n: number, x: number, y: number, z: number, w = 0.42, d = 0.3): number {
  for (let i = 0; i < n; i++) {
    const h = r.range(0.05, 0.1);
    g.at(x + r.range(-0.03, 0.03), y, z, r.range(-0.3, 0.3), () => {
      const k = r.range(0.82, 1);
      g.box(w * k, h, d * k, 0, 0, 0, r.pick(EINBAND), DRY);
      g.box(w * k * 0.97, h * 0.6, d * k * 0.98, 0.012, h * 0.2, 0.012, C.seite, DRY);
    });
    y += h;
  }
  return y;
}
/** Sechskantiger Bleistift auf seiner Stumpfseite, Spitze oben. h ist die Gesamthöhe. */
export function bleistift(g: Geo, r: number, h: number, x: number, y: number, z: number, color: number, o: Opt & { mine?: number } = {}): void {
  const k = r * 2.6, body = h - k;
  g.add(sechseck(), x, y + body / 2, z, r, body, r, color, o);
  g.cyl(r * 0.3, r * 0.98, k * 0.7, x, y + body, z, 0xe3bd8a, { ...o, snow: Math.min(o.snow ?? 0.3, 0.3) }, 6);
  g.cone(r * 0.3, k * 0.3, x, y + body + k * 0.7, z, o.mine ?? color, DRY, 6);
}
let hex: THREE.BufferGeometry | undefined;
const sechseck = (): THREE.BufferGeometry => {
  if (!hex) {
    hex = new THREE.CylinderGeometry(1, 1, 1, 6).toNonIndexed();
    hex.computeVertexNormals();
  }
  return hex;
};
/** Bleistift quer durch den Raum, Spitze bei b */
export function stiftBalken(g: Geo, a: V3, b: V3, r: number, color: number, o: Opt = {}): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), at = (t: number): V3 => [a[0] + (dx * t) / l, a[1] + (dy * t) / l, a[2] + (dz * t) / l];
  g.beam(a, at(l - r * 2.4), r, color, o);
  const turn: Opt = { ...o, ry: Math.atan2(dx, dz), rx: Math.PI / 2 - Math.asin(dy / l) }, m = at(l - r * 1.2);
  g.cone(r, r * 2.4, m[0], m[1] - r * 1.2, m[2], 0xe3bd8a, turn, 6);
}
export const ring = (n: number, r: number, from = 0): [number, number, number][] => Array.from({ length: n }, (_, i) => {
  const a = from + (i / n) * TAU;
  return [Math.sin(a) * r, Math.cos(a) * r, a];
});

/** Dach aus einem aufgeschlagenen, bäuchlings liegenden Buch. First entlang z. */
export type Buchdach = { readonly halb: number; readonly first: number; readonly fall: number; readonly z0: number; readonly z1: number; readonly dick: number; readonly deckel: number; readonly ruecken: number; readonly schnee?: number };
const R0 = 0.42;
export const dachY = (b: Buchdach, x: number): number => {
  const u = Math.max(0, (Math.abs(x) - R0) / (b.halb - R0));
  return b.first - b.fall * (u * 1.3 - u * u * 0.3);
};
/** Unterseite des Buchblocks */
export const blockY = (b: Buchdach, x: number): number => dachY(b, x) - 0.2 - b.dick * 1.24;
export function buchdach(g: Geo, b: Buchdach, seiten = 6): void {
  const line = (s: number, x0: number, x1: number, down: number, n = 10): P2[] => {
    const l = Array.from({ length: n + 1 }, (_, i): P2 => { const x = x0 + ((x1 - x0) * i) / n; return [s * x, dachY(b, x) - down]; });
    return s < 0 ? l.reverse() : l;
  };
  for (const s of [-1, 1]) {
    bogen(g, line(s, R0, b.halb, 0.2), line(s, R0, b.halb, 0), b.z0, b.z1, b.deckel, { snow: b.schnee ?? 0.25 });
    // Buchblock: Lagen, die außen treppig zurückweichen
    const t = (b.dick * 1.24) / seiten;
    for (let i = 0; i < seiten; i++) {
      const in0 = 0.22 + (i % 2) * 0.05, out = b.halb - 0.35 - i * 0.13 - (i % 3) * 0.05;
      bogen(g, line(s, 0.02, out, 0.2 + (i + 1) * t), line(s, 0.02, out, 0.2 + i * t), b.z0 + in0, b.z1 - in0, i % 2 ? C.seite : 0xe6d6b2, DRY);
    }
  }
  // Rücken mit Bünden
  const rueck = (grow: number): P2[] => Array.from({ length: 9 }, (_, i) => { const a = Math.PI - (i / 8) * Math.PI; return [Math.cos(a) * (R0 + 0.2 + grow), b.first - 0.12 + Math.sin(a) * (0.42 + grow)]; });
  const sohle: P2[] = rueck(0).map(([x]) => [x, b.first - 0.34]);
  bogen(g, sohle, rueck(0), b.z0 - 0.04, b.z1 + 0.04, b.ruecken, { snow: b.schnee ?? 0.25 });
  for (const f of [0.1, 0.32, 0.68, 0.9]) {
    const z = b.z0 + (b.z1 - b.z0) * f;
    bogen(g, sohle.map(([x, y]): P2 => [x, y + 0.006]), rueck(0.07), z - 0.13, z + 0.13, C.gold, { snow: 0.1 });
  }
}
/** Außenfläche eines Deckels: u entlang des Firsts, v vom Außenrand (0) zum First. Werte in Einheiten. */
export const deckelFlaeche = (b: Buchdach, s: number, hoch = 0.02): Flaeche => (u, v) => {
  const x = b.halb - v;
  return [s * x, dachY(b, x) + hoch, s > 0 ? b.z1 - u : b.z0 + u];
};
/** Schnee, der bis an den Außenrand gerutscht ist: oben gewellt, vorn eine runde Lippe */
export function schneekante(g: Geo, b: Buchdach, s: number, breit: number): void {
  const nz = 30, quer = [[0, 0], [0.12, 0.7], [0.4, 1], [0.7, 0.95], [0.93, 0.85], [1.02, 0.4], [1.02, -0.5]] as const, pos: number[] = [], idx: number[] = [], w = quer.length;
  for (let i = 0; i <= nz; i++) {
    const t = i / nz, ende = Math.min(1, Math.min(t, 1 - t) * 14 + 0.12), z = b.z0 + 0.04 + (b.z1 - b.z0 - 0.08) * t, tief = breit * (0.8 + 0.28 * Math.sin(t * 17 + s) + 0.16 * Math.sin(t * 41 + s * 2)) * (0.55 + 0.45 * ende), dick = (0.15 + 0.035 * Math.sin(t * 23)) * ende;
    for (const [q, h] of quer) { const x = b.halb - (1 - q) * tief; pos.push(s * x, dachY(b, Math.min(x, b.halb)) + 0.005 + h * dick, z); }
  }
  for (let i = 0; i < nz; i++) for (let k = 0; k < w - 1; k++) {
    const a = i * w + k, f = [a, a + w, a + w + 1, a, a + w + 1, a + 1];
    idx.push(...(s > 0 ? f : f.reverse()));
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.setIndex(idx);
  m.computeVertexNormals();
  const n = m.toNonIndexed();
  m.dispose();
  put(g, n, C.schnee);
}
