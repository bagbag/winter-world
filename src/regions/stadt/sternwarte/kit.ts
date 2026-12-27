import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Pose, V3, WindowSpot } from '../../model.ts';

/** Farben und Körper der Sternwarte. */
export const F = {
  nacht: 0x2a4a80, lid: 0x3d66a3, messing: 0xd9a441, messingDunkel: 0x9a6d2a, gold: 0xffd98a,
  putz: 0xece2cc, stein: 0x8a837a, steinHell: 0xa29a8f, steinDunkel: 0x6f6962,
  brett: 0x9a6238, brettHell: 0xc08a55, brettDunkel: 0x6a4328, balken: 0x54361f, stube: 0xeed5a6, diele: 0xb27a48,
  eisen: 0x33393f, papier: 0xf6eddb, tinte: 0x2d3a55, rot: 0xb8352c, tafel: 0x24423a, kreide: 0xf4f0e2,
  warm: 0xffb765, glut: 0xffc873, linse: 0x7fd0ff, schnee: 0xe6edf6,
} as const;
/** Trocken: hier bleibt kein Schnee liegen. */
export const DRY: Opt = { snow: 0 };

export const windowAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });
/** Punkt auf einer Kugel: `az` um die Hochachse ab +z, `el` über dem Horizont */
export const kugel = (r: number, az: number, el: number): V3 => [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r];

/** Gewölbte Fläche über (u, v) in 0…1, weich schattiert. Ihre Schauseite zeigt von `mitte` weg, mit `innen` dorthin. */
export function haut(g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, mitte: V3, color: number, o: Opt & { innen?: boolean } = {}): void {
  const pos: number[] = [], idx: number[] = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * row + i;
    idx.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
  }
  const p = at(0.5, 0.5), a = at(0.51, 0.5), b = at(0.5, 0.51);
  const n = new THREE.Vector3(a[0] - p[0], a[1] - p[1], a[2] - p[2]).cross(new THREE.Vector3(b[0] - p[0], b[1] - p[1], b[2] - p[2]));
  if (n.dot(new THREE.Vector3(p[0] - mitte[0], p[1] - mitte[1], p[2] - mitte[2])) < 0 !== !!o.innen) idx.reverse();
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  q.setIndex(idx);
  q.computeVertexNormals();
  g.add(q.toNonIndexed(), 0, 0, 0, 1, 1, 1, color, o);
}

/** Drehkörper um y aus (Radius, Höhe); außen von unten nach oben. Jede Stufe bleibt kantig, rundum ist er glatt. */
export function dreh(g: Geo, profil: readonly (readonly [r: number, y: number])[], x: number, y: number, z: number, color: number, o: Opt & { seg?: number } = {}): void {
  const seg = o.seg ?? 20, pos: number[] = [], nor: number[] = [];
  for (let i = 1; i < profil.length; i++) {
    const [r0, y0] = profil[i - 1]!, [r1, y1] = profil[i]!, l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l;
    for (let k = 0; k < seg; k++) {
      const v = (r: number, h: number, d: number) => {
        const a = ((k + d) / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        pos.push(s * r, h, c * r);
        nor.push(s * nr, ny, c * nr);
      };
      if (r0 > 0) { v(r0, y0, 0); v(r0, y0, 1); v(r1, y1, 1); }
      if (r1 > 0) { v(r0, y0, 0); v(r1, y1, 1); v(r1, y1, 0); }
    }
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.add(q, x, y, z, 1, 1, 1, color, o);
}

/** Leiste entlang eines Bogens: `out` weist von der Fläche weg, Breite quer dazu. */
export function leiste(g: Geo, n: number, at: (t: number) => { p: V3; out: V3 }, w: number, h: number, color: number, o: Opt = {}): void {
  const pos: number[] = [], A = new THREE.Vector3(), U = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3();
  const ring = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = at(Math.max(0, t - 0.01)).p, b = at(Math.min(1, t + 0.01)).p, m = at(t);
    A.set(...m.p); U.set(...m.out).normalize(); D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(U, D).normalize().multiplyScalar(w / 2);
    const top = A.clone().addScaledVector(U, h);
    return [A.clone().sub(S), top.clone().sub(S), top.clone().add(S), A.clone().add(S)];
  });
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); };
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) face(ring[i]![k]!, ring[i + 1]![k]!, ring[i + 1]![k + 1]!, ring[i]![k + 1]!);
  face(ring[0]![0]!, ring[0]![1]!, ring[0]![2]!, ring[0]![3]!);
  face(ring[n]![3]!, ring[n]![2]!, ring[n]![1]!, ring[n]![0]!);
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  q.computeVertexNormals();
  g.add(q, 0, 0, 0, 1, 1, 1, color, o);
}

export type P2 = readonly [number, number];
export const kreis = (r: number, x = 0, y = 0, n = 24): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
export const zacken = (n: number, r: number, innen: number): P2[] => Array.from({ length: n * 2 }, (_, i) => {
  const a = Math.PI / 2 + (i / n) * Math.PI, q = i % 2 ? innen : r;
  return [Math.cos(a) * q, Math.sin(a) * q];
});
/** Zahnrad als Umriss, Mitte im Ursprung */
export const zahnrad = (n: number, r: number, tief: number): P2[] => Array.from({ length: n * 4 }, (_, i) => {
  const a = ((i + 0.5) / (n * 4)) * Math.PI * 2, q = i % 4 < 2 ? r : r - tief;
  return [Math.cos(a) * q, Math.sin(a) * q];
});
const umriss = (p: readonly P2[], loch: readonly (readonly P2[])[]): THREE.Shape => {
  const s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...loch.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
/** Platte in der xy-Ebene, Dicke nach +z ab der Lage */
export function platte(g: Geo, p: readonly P2[], dick: number, x: number, y: number, z: number, color: number, o: Opt & { loch?: readonly (readonly P2[])[] } = {}): void {
  const q = new THREE.ExtrudeGeometry(umriss(p, o.loch ?? []), { depth: dick, bevelEnabled: false, curveSegments: 1 });
  g.add(q.index ? q.toNonIndexed() : q, x, y, z, 1, 1, 1, color, o);
}
/** Flacher Aufdruck in der xy-Ebene */
export function druck(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o: Opt & { loch?: readonly (readonly P2[])[] } = {}): void {
  g.add(new THREE.ShapeGeometry(umriss(p, o.loch ?? []), 1).toNonIndexed(), x, y, z, 1, 1, 1, color, { snow: 0, ...o });
}
/** Gezeichneter Zug aus flachen Strichen in der xy-Ebene, leicht überlappend */
export function zug(g: Geo, pts: readonly P2[], w: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!, [bx, by] = pts[i]!, l = Math.hypot(bx - ax, by - ay) || 1, tx = ((bx - ax) / l) * w * 0.4, ty = ((by - ay) / l) * w * 0.4, nx = (-(by - ay) / l) * (w / 2), ny = ((bx - ax) / l) * (w / 2);
    druck(g, [[ax - tx - nx, ay - ty - ny], [bx + tx - nx, by + ty - ny], [bx + tx + nx, by + ty + ny], [ax - tx + nx, ay - ty + ny]], x, y, z, color, o);
  }
}
/** Durchhängende Schnur */
export const schnur = (a: V3, b: V3, tief: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - tief * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
export const kette = (g: Geo, pts: readonly V3[], r: number, color: number, o?: Opt): void => {
  for (let i = 1; i < pts.length; i++) g.beam(pts[i - 1]!, pts[i]!, r, color, o);
};
/** Papierstapel, leicht verrutscht */
export function stapel(g: Geo, x: number, y: number, z: number, h: number, rng: () => number, band = false): void {
  const n = Math.max(2, Math.round(h / 0.045));
  for (let i = 0; i < n; i++) g.box(0.27, h / n - 0.006, 0.35, x + (rng() - 0.5) * 0.05, y + (i * h) / n, z + (rng() - 0.5) * 0.05, i % 3 === 1 ? 0xe4d6b8 : F.papier, { ry: (rng() - 0.5) * 0.5, snow: 0 });
  if (band) g.box(0.06, h + 0.012, 0.4, x, y, z, F.rot, DRY);
}
/** Laterne mit Glasleib, Fuß bei y */
export function laterne(g: Geo, x: number, y: number, z: number, k = 1): void {
  g.at(x, y, z, 0, () => {
    g.cyl(0.12, 0.14, 0.05, 0, 0, 0, F.eisen, {}, 8);
    g.cyl(0.085, 0.085, 0.2, 0, 0.05, 0, F.glut, { glow: 3.2, snow: 0 }, 8);
    for (let i = 0; i < 4; i++) g.box(0.018, 0.22, 0.018, Math.sin(i * 1.571 + 0.78) * 0.115, 0.04, Math.cos(i * 1.571 + 0.78) * 0.115, F.eisen, DRY);
    g.cone(0.17, 0.13, 0, 0.25, 0, F.eisen, { snow: 0.6 }, 8);
    g.torus(0.04, 0.01, 0, 0.4, 0, F.eisen, DRY);
  }, k);
}

/** Querachse eines Rohrs, das nach +z zeigt */
export const QUER = new THREE.Vector3(1, 0, 0);
/** Drehung erst um die eigene Achse, dann um die Hochachse, dann `vor` entlang der Blickrichtung; `setPose` rechnet in XYZ. */
export function dreht(az: number, achse: THREE.Vector3, winkel: number, vor = 0): Pose {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), az).multiply(new THREE.Quaternion().setFromAxisAngle(achse, winkel));
  const e = new THREE.Euler().setFromQuaternion(q), p = new THREE.Vector3(0, 0, vor).applyQuaternion(q);
  return { rx: e.x, ry: e.y, rz: e.z, x: p.x, y: p.y, z: p.z };
}
