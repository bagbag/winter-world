import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { STROM } from './masse.ts';

/** Farben und Körper des Klubs */
export const C = {
  diele: 0xa8733f, dieleDunkel: 0x7d5230, holz: 0xb07a45, holzHell: 0xd2a56a, holzDunkel: 0x5e3d26, putz: 0xead9b4, täfelung: 0x3f6672, leiste: 0x2f4d58,
  messing: 0xd9a441, eisen: 0x2f353a, stahl: 0xaab4ba, papier: 0xf6eddb, tinte: 0x2d3a55, blaupause: 0x2f5f94, kork: 0xb98a58,
  rot: 0xb8352c, senf: 0xd9a83a, grün: 0x3f7a55, blau: 0x3d6ea3, creme: 0xf0e4c8, rosa: 0xd98a92, email: 0x2f6b52, warm: 0xffcf8a, mond: 0xfff1c4, tafel: 0x24423a,
} as const;
/** Trocken: hier bleibt kein Schnee liegen. */
export const DRY: Opt = { snow: 0 };
export const HOLZ: Opt = { snow: 0, stuff: 'holz' };
export const STAHL: Opt = { snow: 0, stuff: 'metall' };
export const STOFF: Opt = { snow: 0, stuff: 'stoff' };

/** Fläche über (u, v) in 0…1, weich schattiert, Schauseite nach oben. `farbe` färbt je Ecke. */
export function haut(nu: number, nv: number, at: (u: number, v: number) => V3, farbe?: (u: number, v: number, p: V3) => THREE.Color): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = at(i / nu, j / nv);
    pos.push(...p);
    if (farbe) col.push(...farbe(i / nu, j / nv, p).toArray());
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * row + i;
    idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (farbe) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
/** Umriss in der xy-Ebene, Dicke nach +z */
export function platte(g: Geo, p: readonly (readonly [number, number])[], dick: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
  const s = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), { depth: dick, bevelEnabled: false });
  g.add(s.index ? s.toNonIndexed() : s, x, y, z, 1, 1, 1, color, { snow: 0, ...o });
}
/** Punkte auf einem Bogen, Winkel ab +x gegen den Uhrzeiger */
export const bogen = (r: number, a0: number, a1: number, n: number, x = 0, y = 0): [number, number][] => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [x + Math.cos(a) * r, y + Math.sin(a) * r];
});
/** Durchgehendes Rohr über viele Punkte */
export const rohr = (g: Geo, pts: readonly V3[], r: number, color: number, o: Opt = DRY): void => {
  for (let i = 1; i < pts.length; i++) g.beam(pts[i - 1]!, pts[i]!, r, color, o);
};
export const mal = (n: number, fn: (i: number) => void): void => {
  for (let i = 0; i < n; i++) fn(i);
};

/** Kleiner Ring mit wenig Dreiecken: Henkel, Topfrand */
const reif = new THREE.TorusGeometry(1, 0.22, 4, 9).toNonIndexed();
const ring = (g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt): void => void g.add(reif, x, y, z, r, r, r, color, o);

export function becher(g: Geo, x: number, y: number, z: number, color: number, ry = 0): void {
  g.at(x, y, z, ry, () => {
    g.cyl(0.042, 0.036, 0.085, 0, 0, 0, color, DRY, 14);
    g.cyl(0.035, 0.035, 0.003, 0, 0.084, 0, 0x4a2c1c, DRY, 12);
    ring(g, 0.025, 0.05, 0.045, 0, color, DRY);
  });
}
/** Farbtopf, offen, mit Klecks am Rand */
export function farbtopf(g: Geo, x: number, y: number, z: number, color: number, deckel: boolean): void {
  g.cyl(0.046, 0.046, 0.07, x, y, z, 0xc9ccd0, STAHL, 14);
  g.cyl(0.0475, 0.0475, 0.034, x, y + 0.014, z, color, DRY, 14);
  ring(g, 0.043, x, y + 0.07, z, 0xdfe2e4, { ...STAHL, rx: Math.PI / 2, sz: 0.5 });
  g.cyl(0.04, 0.04, 0.004, x, y + 0.068, z, color, { snow: 0 }, 14);
  g.box(0.012, 0.04, 0.004, x + 0.012, y + 0.034, z + 0.046, color, DRY);
  if (deckel) g.cyl(0.046, 0.046, 0.008, x + 0.075, y, z + 0.055, 0xdfe2e4, STAHL, 14).cyl(0.034, 0.034, 0.004, x + 0.075, y + 0.008, z + 0.055, color, DRY, 12);
}
export function pinsel(g: Geo, a: V3, b: V3, color: number): void {
  const q = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  g.beam(a, q(0.7), 0.0075, C.holzHell, DRY).beam(q(0.7), q(0.84), 0.009, C.stahl, STAHL).beam(q(0.84), b, 0.0085, color, DRY);
}
/** Bastelhäuschen. `fertig` 0 Bodenplatte, 1 Wände, 2 Dachstuhl, 3 Dach, 4 mit Schnee und Licht */
export function haeuschen(g: Geo, x: number, y: number, z: number, ry: number, k: number, wand: number, dach: number, fertig: number): void {
  g.at(x, y, z, ry, () => {
    const w = 0.26, d = 0.2, h = 0.17, t = 0.012;
    g.box(w + 0.05, 0.008, d + 0.05, 0, 0, 0, fertig > 3 ? 0xe6edf6 : 0xc9b894, DRY);
    if (fertig < 1) return;
    // Wände aus Pappe, oben offen; nach oben heller, wie frisch gestrichen
    for (const s of [-1, 1]) {
      g.box(w, h, t, 0, 0.008, (s * (d - t)) / 2, wand, { snow: 0, stuff: 'putz' });
      if (fertig === 1) g.box(t, h * 0.9, d - t * 2, (s * (w - t)) / 2, 0.008, 0, 0xd9c9a4, DRY);
      else platte(g, [[-d / 2 + t, 0], [d / 2 - t, 0], [d / 2 - t, h], [0, h + 0.1], [-d / 2 + t, h]], t, (s * w) / 2 - (s > 0 ? t : 0), 0.008, 0, wand, { ry: Math.PI / 2, stuff: 'putz' });
      for (const q of [-1, 1]) {
        g.box(0.045, 0.06, 0.006, q * 0.075, 0.07, s * (d / 2 + 0.001), fertig > 3 ? C.warm : 0x35404a, { snow: 0, ...(fertig > 3 ? { glow: 1.6, q: STROM } : {}) });
        g.box(0.057, 0.008, 0.012, q * 0.075, 0.062, s * (d / 2 + 0.002), C.creme, DRY).box(0.057, 0.008, 0.012, q * 0.075, 0.13, s * (d / 2 + 0.002), C.creme, DRY);
      }
    }
    g.box(0.05, 0.095, 0.008, 0, 0.008, d / 2 + 0.001, C.rot, DRY);
    if (fertig === 2) mal(5, (i) => {
      const u = -w / 2 + 0.02 + (i * (w - 0.04)) / 4;
      for (const s of [-1, 1]) g.beam([u, h - 0.006, s * (d / 2 + 0.018)], [u, h + 0.112, 0], 0.005, C.holzHell, DRY);
    });
    if (fertig === 2) g.beam([-w / 2 - 0.01, h + 0.112, 0], [w / 2 + 0.01, h + 0.112, 0], 0.006, C.holzHell, DRY);
    if (fertig > 2) {
      for (const s of [-1, 1]) g.box(w + 0.05, 0.012, 0.165, 0, h + 0.045, s * 0.058, fertig > 3 ? 0xe6edf6 : dach, { snow: 0, rx: s * 0.79, stuff: fertig > 3 ? 'schnee' : 'lack' });
      g.box(0.035, 0.1, 0.035, 0.07, h + 0.045, 0.035, 0x8a4a36, DRY);
      if (fertig > 3) g.box(0.042, 0.012, 0.042, 0.07, h + 0.145, 0.035, 0xe6edf6, DRY);
    }
  }, k);
}
/** Offener Karton oder Kiste ohne Deckel */
export function kiste(g: Geo, w: number, h: number, d: number, color: number, o: Opt = HOLZ): void {
  const t = 0.018;
  g.box(w, t, d, 0, 0, 0, color, o);
  for (const s of [-1, 1]) g.box(w, h, t, 0, 0, (s * (d - t)) / 2, color, o).box(t, h, d - t * 2, (s * (w - t)) / 2, 0, 0, color, o);
}
export const kreis = (n: number, r: number, fn: (x: number, y: number, a: number, i: number) => void): void => mal(n, (i) => {
  const a = (i / n) * TAU;
  fn(Math.cos(a) * r, Math.sin(a) * r, a, i);
});
