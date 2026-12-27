import * as THREE from 'three';
import { TAU } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { QUARTERS, crossingDefs, portals, roads, trafos } from '../world/layout.ts';
import { Geo } from './geo.ts';
import { matStatic, sign } from './material.ts';

const SNOW = 0xe6edf6;

export type Smoke = { x: number; y: number; z: number };
export type Built = {
  group: THREE.Group; bars: { pivot: THREE.Object3D; i: number; side: number }[]; signals: { mesh: THREE.Mesh; i: number }[];
};

/** Bahnübergänge, Trafohäuschen und Tunnelportale. Alles Feste landet in `g`. */
export function buildBuildings(g: Geo): Built {
  const group = new THREE.Group();

  const o = pose();
  /* ------------------------------------------------------- Bahnübergänge */
  const bars: Built['bars'] = [], signals: Built['signals'] = [];
  crossingDefs.forEach((c, i) => {
    const r = roads.find((q) => q.id === c.road)!;
    r.path.at(c.sRoad, o);
    const ry = Math.atan2(o.dx, o.dz);
    for (const s of [1, -1]) {
      // Jede Schranke steht rechts der Fahrspur, die auf das Gleis zufährt
      const px = c.x - o.dx * 2.9 * s - o.dz * 2.75 * s, pz = c.z - o.dz * 2.9 * s + o.dx * 2.75 * s;
      g.box(0.5, 1.05, 0.5, px, 0, pz, 0xd9d5cc, { ry });
      g.cyl(0.06, 0.06, 2.4, px + o.dz * 0.55 * -s, 0, pz + o.dx * 0.55 * s, 0xd9d5cc, {}, 6);
      for (const a of [0.75, -0.75]) g.box(1.15, 0.17, 0.05, px + o.dz * 0.55 * -s, 2.2, pz + o.dx * 0.55 * s, a > 0 ? 0xc23a35 : 0xf4f1ea, { ry, rz: a, snow: 0 });
      const lg = new Geo();
      lg.snow = 0;
      lg.ball(0.15, 0, 0, 0, 0xff3a24, { glow: -3 }, 8);
      const lm = lg.mesh(matStatic, false, false);
      lm.position.set(px + o.dz * 0.55 * -s, 1.72, pz + o.dx * 0.55 * s);
      group.add(lm);
      signals.push({ mesh: lm, i });
      const pivot = new THREE.Group();
      const outer = new THREE.Group();
      outer.position.set(px, 0.92, pz);
      outer.rotation.y = ry + (s > 0 ? Math.PI : 0) + Math.PI;
      const bg = new Geo();
      bg.snow = 0;
      for (let k = 0; k < 9; k++) bg.box(0.62, 0.12, 0.12, 0.35 + k * 0.62, -0.06, 0, k % 2 ? 0xf4f1ea : 0xc23a35);
      bg.box(0.7, 0.3, 0.2, -0.45, -0.15, 0, 0x55585f);
      const bm = bg.mesh(matStatic);
      pivot.add(bm);
      outer.add(pivot);
      group.add(outer);
      bars.push({ pivot, i, side: s });
    }
  });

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

  return { group, bars, signals };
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
