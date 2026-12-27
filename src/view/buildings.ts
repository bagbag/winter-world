import * as THREE from 'three';
import { TAU, makeRng } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { QUARTERS, crossingDefs, houses, portals, roads, trafos, type House } from '../world/layout.ts';
import { Geo } from './geo.ts';
import { matStatic, sign } from './material.ts';
import type { Lamp, LightMap } from './lightmap.ts';
import { KIND, type Win } from './windows.ts';

const SNOW = 0xe6edf6;
const WARM = 0xffb765;
const WALLS: Record<House['style'], number[]> = {
  fachwerk: [0xe9dcc0, 0xe6cfa6, 0xdfe0cf, 0xecd3bd],
  putz: [0xd9a35e, 0xc9735a, 0x8fa9a0, 0xdcc48a, 0x9db0c0, 0xc78f86, 0xe3d9c4],
  backstein: [0x9b4f3b, 0x8a4637, 0xa35b41],
  holz: [0x7a5236, 0x8a6240, 0x6a4a38, 0x7f3b33],
};
const ROOFS = [0x7d3a2c, 0x8f4632, 0x5a4a4a, 0x4c5560, 0x6e3530];

export type Smoke = { x: number; y: number; z: number };
export type Built = {
  group: THREE.Group; bars: { pivot: THREE.Object3D; i: number; side: number }[]; signals: { mesh: THREE.Mesh; i: number }[];
  /** Licht vor der Haustür, nach Hausnummer */
  porch: Lamp[];
};

/** Gewöhnliche Häuser, Bahnübergänge, Trafohäuschen und Tunnelportale. Alles Feste landet in `g`. */
export function buildBuildings(g: Geo, wins: Win[], smokes: Smoke[], light: LightMap): Built {
  const group = new THREE.Group();
  const porch: Lamp[] = [];
  const rng = makeRng(8);
  const mat = new THREE.Matrix4();
  const win = (x: number, y: number, z: number, ry: number, w: number, h: number, house: number, q: number, seed: number, kind: number = KIND.zufall) => {
    mat.makeRotationY(ry).setPosition(x, y, z);
    wins.push({ m: mat.clone(), w, h, house, q, seed, kind });
  };
  /** Lokale Koordinaten eines gedrehten Gebäudes nach außen rechnen */
  const loc = (x: number, z: number, ry: number) => (lx: number, lz: number): [number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

  /* ------------------------------------------------------------ Wohnhäuser */
  for (const h of houses) {
    g.q = h.quarter;
    const wall = WALLS[h.style][Math.floor(h.hue * WALLS[h.style].length)]!;
    const roofC = ROOFS[Math.floor(h.roof * ROOFS.length)]!;
    const FH = h.role === 'chalet' ? 1.65 : 2;
    const H = h.floors * FH + 0.35;
    const L = loc(h.x, h.z, h.ry);
    const club = h.role === 'club';
    g.at(h.x, h.y, h.z, h.ry, () => {
      const { w, d } = h;
      g.box(w + 0.16, 0.5, d + 0.16, 0, -0.18, 0, 0x7a746e);
      if (club) {
        // Aufgeschnitten: Wände, Boden, offener Dachstuhl
        for (const s of [-1, 1]) {
          g.box(0.22, H, d, (s * (w - 0.22)) / 2, 0.1, 0, wall);
          g.box(w, H, 0.22, 0, 0.1, (s * (d - 0.22)) / 2, wall);
        }
        g.box(w - 0.3, 0.2, d - 0.3, 0, FH + 0.1, 0, 0xa9794c, { snow: 0 });
      } else g.box(w, H, d, 0, 0.1, 0, wall);

      if (h.style === 'fachwerk') {
        const B = 0x4a2f20;
        for (let f = 0; f <= h.floors; f++) {
          const y = 0.12 + f * FH;
          for (const s of [-1, 1]) g.box(w + 0.1, 0.17, 0.1, 0, y, (s * d) / 2, B);
          for (const s of [-1, 1]) g.box(0.1, 0.17, d + 0.1, (s * w) / 2, y, 0, B);
        }
        for (const s of [-1, 1])
          for (const k of [-1, -0.36, 0.36, 1]) {
            g.box(0.16, H, 0.1, k * (w / 2 - 0.05), 0.1, (s * d) / 2, B);
            g.box(0.1, H, 0.16, (s * w) / 2, 0.1, k * (d / 2 - 0.05), B);
          }
        for (let f = 1; f < h.floors; f++)
          for (const s of [-1, 1]) g.beam([s * (w / 2 - 0.1), 0.2 + f * FH, d / 2 + 0.02], [s * w * 0.2, 0.05 + (f + 1) * FH, d / 2 + 0.02], 0.075, B);
      }
      if (h.style === 'holz') for (let y = 0.4; y < H; y += 0.42) g.box(w + 0.07, 0.07, d + 0.07, 0, y, 0, 0x55392a);
      if (h.style === 'backstein') for (let f = 1; f <= h.floors; f++) g.box(w + 0.12, 0.13, d + 0.12, 0, f * FH, 0, 0xd8c8ac);

      // Dach
      const top = H + 0.1;
      const RH = (h.gable ? w : d) * (h.role === 'chalet' ? 0.36 : h.style === 'holz' ? 0.5 : 0.62);
      if (club) {
        g.box(w + 0.3, 0.16, 0.36, 0, top, d / 2, 0x8a5c38);
        g.box(w + 0.3, 0.16, 0.36, 0, top, -d / 2, 0x8a5c38);
        for (const s of [-1, 1]) g.box(0.36, 0.16, d + 0.3, (s * w) / 2, top, 0, 0x8a5c38);
      } else {
        const [rw, rd, rr] = h.gable ? [d + 0.7, w + 0.7, Math.PI / 2] : [w + 0.7, d + 0.7, 0];
        g.roof(rw - 0.62, RH - 0.1, rd - 0.72, 0, top - 0.02, 0, wall, { ry: rr, snow: 0 });
        g.roof(rw, RH, rd, 0, top - 0.02, 0, roofC, { ry: rr, snow: 0 });
        // Schneelast: etwas kürzer als das Dach, damit die Ziegel am Rand hervorschauen
        g.roof(rw - 0.16, RH * 0.98, rd * 0.94, 0, top + 0.17, 0, SNOW, { ry: rr });
        g.cyl(0.12, 0.12, rw - 0.2, 0, 0, 0, SNOW, { sx: 1 }, 6);
        // Eiszapfen
        for (let i = 0; i < 9; i++) {
          const u = (i / 8 - 0.5) * (rw - 0.4), l = 0.12 + rng() * 0.3;
          for (const s of [-1, 1]) {
            const a = h.gable ? [(s * rd) / 2 - s * 0.05, u] : [u, (s * rd) / 2 - s * 0.05];
            g.cone(0.045, -l, a[0]!, top - 0.02, a[1]!, 0xcfe3f2, { snow: 0 }, 5);
          }
        }
        const cx = (rng() - 0.5) * w * 0.4, cz = -d * 0.18;
        g.box(0.55, RH * 0.75 + 0.7, 0.55, cx, top + RH * 0.25, cz, 0x7c4636);
        g.box(0.7, 0.14, 0.7, cx, top + RH + 0.68, cz, 0x5c3a30);
        const [sx, sz] = L(cx, cz);
        smokes.push({ x: sx, y: h.y + top + RH + 0.9, z: sz });
        // Lichterkette an der Traufe bzw. am Giebel
        if (h.seed > 0.3) {
          const cols = h.seed > 0.75 ? [0xff6a4a, 0xffc45a, 0x6fd08a, 0x6fb4ff] : [WARM];
          const n = 13;
          for (let i = 0; i <= n; i++) {
            const u = i / n - 0.5;
            const c = cols[i % cols.length]!;
            if (h.gable) g.ball(0.065, u * (w + 0.66), top + (0.5 - Math.abs(u)) * 2 * RH - 0.1, d / 2 + 0.4, c, { glow: 3.2, snow: 0 }, 5);
            else g.ball(0.065, u * (w + 0.6), top - 0.09 - Math.abs(Math.sin(u * 9)) * 0.1, d / 2 + 0.36, c, { glow: 3.2, snow: 0 }, 5);
          }
        }
      }

      // Haustür mit Kranz und Stufe
      const dc = [0x7a2b2b, 0x2f5a46, 0x31506e, 0x6b4423][Math.floor(h.seed * 4)]!;
      g.box(1.02, 1.62, 0.1, 0, 0.12, d / 2 + 0.02, 0xe5dcc8, { snow: 0 });
      g.box(0.8, 1.46, 0.1, 0, 0.14, d / 2 + 0.05, dc, { snow: 0 });
      g.box(1.15, 0.14, 0.55, 0, -0.02, d / 2 + 0.25, 0x8d877f);
      g.torus(0.2, 0.06, 0, 1.16, d / 2 + 0.13, 0x2c5b34, { snow: 0.3 });
      g.ball(0.05, 0, 0.98, d / 2 + 0.17, 0xc22d2d, { snow: 0 }, 5);
      g.box(1.3, 0.09, 0.55, 0, 1.86, d / 2 + 0.25, roofC);
      g.ball(0.09, 0.66, 1.55, d / 2 + 0.16, WARM, { glow: 3, snow: 0 }, 6);
    });

    // Fenster
    const kind = h.role === 'bäckerei' ? KIND.backstube : KIND.zufall;
    for (let f = 0; f < h.floors; f++) {
      const y = h.y + 0.1 + f * FH + 1.12;
      const side = (n: number, span: number, ry: number, depth: number, front: boolean) => {
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n - 0.5) * span;
          if (front && f === 0 && Math.abs(u) < 0.95) continue;
          const lx = Math.sin(ry) * (depth + 0.045) + Math.cos(ry) * u, lz = Math.cos(ry) * (depth + 0.045) - Math.sin(ry) * u;
          const [x, z] = L(lx, lz);
          const ww = 0.86, wh = h.role === 'chalet' ? 0.86 : 1.02;
          win(x, y, z, h.ry + ry, ww, wh, h.id, h.quarter, rng(), front && f === 0 ? kind : KIND.zufall);
          g.at(h.x, h.y, h.z, h.ry, () =>
            g.at(lx, 0, lz, ry, () => {
              const yy = 0.1 + f * FH + 1.12 - wh / 2;
              g.box(ww + 0.22, 0.09, 0.2, 0, yy - 0.1, 0.04, 0xd9d2c2);
              if (h.style !== 'backstein' && h.hue > 0.35) for (const s of [-1, 1]) g.box(0.3, wh, 0.06, s * (ww / 2 + 0.19), yy, 0.0, dcShutter(h.seed), { snow: 0 });
            }),
          );
        }
      };
      const nf = h.w > 6 ? 4 : 3;
      side(f === 0 ? 4 : nf, h.w - 0.6, 0, h.d / 2, true);
      side(2, h.d - 1.2, Math.PI / 2, h.w / 2, false);
      side(2, h.d - 1.2, -Math.PI / 2, h.w / 2, false);
      side(3, h.w - 0.6, Math.PI, h.d / 2, false);
    }
    const [lx, lz] = L(0, h.d / 2 + 1.5);
    porch.push(light.add(lx, lz, 4.2, WARM, h.quarter, 0.55, () => 0));
  }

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
      g.box(3.2, 4, 0.1, 0, 0.02, -0.42, 0x050506, { snow: 0 });
    });
  }

  return { group, bars, signals, porch };
}

const dcShutter = (s: number): number => [0x4f6b52, 0x7a3a33, 0x3f5a73, 0x6e5233][Math.floor(((s * 7.7) % 1) * 4)]!;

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
