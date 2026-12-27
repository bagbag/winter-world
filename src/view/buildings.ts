import * as THREE from 'three';
import { TAU } from '../core/math.ts';
import { QUARTERS, portals, trafos } from '../world/layout.ts';
import { Geo } from './geo.ts';
import { sign } from './material.ts';

const SNOW = 0xe6edf6;

export type Smoke = { x: number; y: number; z: number };

/** Trafohäuschen und Tunnelportale. Alles Feste landet in `g`, die Schilder in der Gruppe. */
export function buildBuildings(g: Geo): THREE.Group {
  const group = new THREE.Group();

  /* --------------------------------------------------------- Trafohäuschen */
  for (const t of trafos) {
    g.at(t.x, 0, t.z, t.ry, () => {
      g.box(1.7, 2.1, 1.5, 0, 0, 0, 0x6f7f74);
      g.roof(2.1, 0.7, 1.9, 0, 2.1, 0, 0x4c5560);
      g.roof(2, 0.7, 1.75, 0, 2.24, 0, SNOW);
      g.box(0.9, 1.5, 0.06, 0, 0.1, 0.77, 0x4d5b52, { snow: 0 });
      g.box(0.32, 0.32, 0.04, 0, 1.1, 0.82, 0xe9b83a, { rz: Math.PI / 4, snow: 0 });
      g.ball(0.07, 0.6, 1.85, 0.8, 0x7cff9a, { glow: 3, q: t.q, snow: 0 }, 6);
    });
    const s = sign(QUARTERS[t.q]!, 1.3, 0.24, { bg: '#e9e2d2', fg: '#2a2a2a', px: 120 });
    s.position.set(t.x + Math.sin(t.ry) * 0.79, 1.86, t.z + Math.cos(t.ry) * 0.79);
    s.rotation.y = t.ry;
    group.add(s);
  }

  /* ------------------------------------------------------- Tunnelportale */
  g.stuff = 'bruchstein';
  for (const p of portals) {
    const ry = Math.atan2(p.dx, p.dz), y = 0;
    g.at(p.x + p.dx * 0.6, y, p.z + p.dz * 0.6, ry, () => {
      const st = 0x8a8178;
      for (const s of [-1, 1]) {
        g.box(3.2, 7.6, 1, s * 3.1, -0.3, 0, st);
        g.box(0.9, 7.9, 1.3, s * 4.7, -0.3, 0.1, 0x776f67);
      }
      g.box(9.6, 3.6, 1, 0, 3.7, 0, st);
      g.box(10.4, 0.4, 1.5, 0, 7.3, 0, 0x776f67);
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI;
        g.box(0.62, 0.6, 1.2, Math.cos(a) * 1.72, 2.2 + Math.sin(a) * 1.5, 0.08, 0xa59c90, { rz: a - Math.PI / 2, snow: 0.3 });
      }
      g.box(3.2, 4, 0.1, 0, 0.02, -0.42, 0x050506, { snow: 0, stuff: 'lack' });
    });
  }

  return group;
}

/** Flaschenbürsten-Etage: ausgefranster Kegel, dessen Spitzen Schnee tragen. */
export function brush(n: number, jag: number, green: number, frost = 1): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const G = new THREE.Color(green), D = G.clone().multiplyScalar(0.45), W = new THREE.Color(0xe4ebf5);
  const tip = G.clone().lerp(W, 0.92 * frost), dent = G.clone().lerp(W, 0.22 * frost), top = G.clone().lerp(W, 0.12 * frost);
  const p = (k: number): [number, number, number] => {
    const a = (k / n) * TAU, r = k % 2 ? 1 : 1 - jag;
    return [Math.cos(a) * r, k % 2 ? -0.07 : 0.05, Math.sin(a) * r];
  };
  // Zwischenring, damit der Schnee nur außen liegt
  const mid = (k: number): [number, number, number] => {
    const q = p(k);
    return [q[0] * 0.6, 0.4 + q[1] * 0.6, q[2] * 0.6];
  };
  const put = (v: readonly number[], c: THREE.Color) => {
    pos.push(...v);
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = p(i), b = p(j), ma = mid(i), mb = mid(j), ca = i % 2 ? tip : dent, cb = j % 2 ? tip : dent;
    put([0, 1, 0], top), put(mb, G), put(ma, G);
    put(ma, G), put(mb, G), put(b, cb);
    put(ma, G), put(b, cb), put(a, ca);
    put([0, 0.2, 0], D), put(a, D), put(b, D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

let star5: THREE.BufferGeometry | null = null;
export function starGeo(): THREE.BufferGeometry {
  if (star5) return star5;
  const pos: number[] = [];
  const pt = (i: number): [number, number, number] => {
    const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.42 : 1;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  for (let i = 0; i < 10; i++) pos.push(0, 0, 0.28, ...pt(i), ...pt(i + 1), 0, 0, -0.28, ...pt(i + 1), ...pt(i));
  star5 = new THREE.BufferGeometry();
  star5.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  star5.computeVertexNormals();
  return star5;
}
