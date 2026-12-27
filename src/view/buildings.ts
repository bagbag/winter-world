import * as THREE from 'three';
import { TAU, makeRng } from '../core/math.ts';
import { pose } from '../core/path.ts';
import {
  BRIDGE, PEAK, PLATEAU, QUARTERS, RUIN, TWEEZERS, crossingDefs, hasWalk, heightAt, houses, portals, quarterAt, roads, trafos, walk, poi,
  type House,
} from '../world/layout.ts';
import { hallSlot } from '../sim/parcels.ts';
import { Geo } from './geo.ts';
import { matStatic, sign } from './material.ts';
import type { LightMap } from './lightmap.ts';
import { KIND, SLOT, Windows, type Win } from './windows.ts';

const SNOW = 0xe6edf6;
const WARM = 0xffb765;
const WOOD = 0x6b4a30;
const WALLS: Record<House['style'], number[]> = {
  fachwerk: [0xe9dcc0, 0xe6cfa6, 0xdfe0cf, 0xecd3bd],
  putz: [0xd9a35e, 0xc9735a, 0x8fa9a0, 0xdcc48a, 0x9db0c0, 0xc78f86, 0xe3d9c4],
  backstein: [0x9b4f3b, 0x8a4637, 0xa35b41],
  holz: [0x7a5236, 0x8a6240, 0x6a4a38, 0x7f3b33],
};
const ROOFS = [0x7d3a2c, 0x8f4632, 0x5a4a4a, 0x4c5560, 0x6e3530];

export type Smoke = { x: number; y: number; z: number; house: number };
export type Built = {
  group: THREE.Group; windows: Windows; smokes: Smoke[]; bars: { pivot: THREE.Object3D; i: number; side: number }[];
  signals: { mesh: THREE.Mesh; i: number }[]; dome: THREE.Group; tube: THREE.Object3D; banner: THREE.Mesh & { write: (t: string) => void };
  board: THREE.Mesh & { write: (t: string) => void }; clubTable: THREE.Vector3; clockHands: THREE.Object3D[][];
};

export function buildBuildings(light: LightMap): Built {
  const group = new THREE.Group();
  const g = new Geo();
  const wins: Win[] = [];
  const smokes: Smoke[] = [];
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
        smokes.push({ x: sx, y: h.y + top + RH + 0.9, z: sz, house: h.id });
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
    houseLights.push(light.add(lx, lz, 4.2, WARM, h.quarter, 0.55, () => 0));
  }

  /* ------------------------------------------------------- Ladenschilder */
  const shop = (role: House['role'], text: string, o: Parameters<typeof sign>[3]) => {
    const h = houses.find((q) => q.role === role)!;
    const s = sign(text, 3.1, 0.52, { px: 110, ...o });
    const [x, z] = loc(h.x, h.z, h.ry)(0, h.d / 2 + 0.16);
    s.position.set(x, h.y + 2.26, z);
    s.rotation.y = h.ry;
    group.add(s);
  };
  shop('bäckerei', 'Bäckerei Krume', { bg: '#7a2b2b' });
  shop('club', 'Modellbauklub Kleine Welt', { bg: '#23415c' });
  shop('gasthof', 'Zum Tellerrand', { bg: '#2f4a33' });
  shop('schule', 'Alte Schule', { bg: '#4a3b2a' });
  shop('post', 'Postamt', { bg: '#d2a23a', fg: '#2a2118' });

  /* ---------------------------------------------------------------- Kirche */
  g.q = 0;
  const church = 0xd8cdb8;
  g.at(-22, 0, -21, 0, () => {
    g.box(7.4, 0.5, 14.4, 0, -0.15, -1, 0x837c74);
    g.box(7, 6, 11, 0, 0.1, -2.2, church, { glow: 0.07 });
    g.roof(11.6, 5, 8, 0, 6.05, -2.2, 0x5a4a4a, { ry: Math.PI / 2 });
    g.roof(11.2, 4.95, 7.6, 0, 6.25, -2.2, SNOW, { ry: Math.PI / 2 });
    g.cyl(2.6, 2.6, 5.6, 0, 0.1, -7.6, church, {}, 8);
    g.cone(3, 3.4, 0, 5.7, -7.6, SNOW, {}, 8);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      g.box(0.5, 4.6, 0.6, s * 3.65, 0.1, 2 - i * 2.8, 0xb8ab95);
      g.box(0.6, 0.12, 0.7, s * 3.68, 4.7, 2 - i * 2.8, SNOW);
    }
    // Turm
    g.box(3.9, 11.5, 3.9, 0, 0.1, 5.2, church, { glow: 0.13 });
    for (const y of [4, 8, 11.4]) g.box(4.2, 0.24, 4.2, 0, y, 5.2, 0xb8ab95);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.cone(0.42, 1.5, sx * 1.75, 11.6, 5.2 + sz * 1.75, 0x4c6a5c, {}, 4);
    g.cone(2.5, 7.4, 0, 11.6, 5.2, 0x3f6656, { ry: Math.PI / 4, snow: 0.8 }, 4);
    g.ball(0.24, 0, 19, 5.2, 0xe2b64c, { snow: 0 });
    g.box(0.1, 1.1, 0.1, 0, 19.1, 5.2, 0xe2b64c, { snow: 0 });
    g.box(0.6, 0.1, 0.1, 0, 19.75, 5.2, 0xe2b64c, { snow: 0 });
    g.box(1.9, 2.7, 0.2, 0, 0.1, 7.14, 0x8f8272);
    g.box(1.4, 2.3, 0.2, 0, 0.1, 7.2, 0x5c3a26);
    g.box(2.6, 0.2, 0.9, 0, -0.03, 7.6, 0x8d877f);
    for (const s of [-1, 1]) g.box(0.06, 1.6, 1.1, s * 1.97, 9.2, 5.2, 0x2c2622, { snow: 0 });
    g.box(1.1, 1.6, 0.06, 0, 9.2, 3.23, 0x2c2622, { snow: 0 });
  });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) win(-22 + s * 3.54, 3.2, -20.4 - i * 2.8, (s * Math.PI) / 2, 1, 2.9, SLOT.kirche, 0, 0.92 + i * 0.01, KIND.bogen);
  const clockHands: THREE.Object3D[][] = [];
  const clock = (x: number, y: number, z: number, ry: number, r: number) => {
    const c = new THREE.Group();
    const cg = new Geo();
    cg.q = quarterAt(x, z);
    cg.snow = 0;
    cg.cyl(r, r, 0.08, 0, 0, 0, 0xf7edd4, { rx: Math.PI / 2, glow: 0.55 }, 24);
    cg.torus(r, r * 0.09, 0, 0.04, 0.02, 0x6a4a22);
    for (let i = 0; i < 12; i++) cg.box(r * 0.07, r * 0.2, 0.03, Math.sin((i * TAU) / 12) * r * 0.78, 0.04 + Math.cos((i * TAU) / 12) * r * 0.78 - r * 0.1, 0.05, 0x3a2a1c);
    const face = cg.mesh(matStatic, false);
    c.add(face);
    const hands = [0.5, 0.76].map((l, i) => {
      const hg = new Geo();
      hg.snow = 0;
      hg.box(r * (i ? 0.07 : 0.11), r * l, 0.03, 0, -r * 0.08, 0, 0x1d1510);
      const m = hg.mesh(matStatic, false);
      m.position.set(0, 0.04, 0.09 + i * 0.03);
      c.add(m);
      return m;
    });
    clockHands.push(hands);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    group.add(c);
  };
  clock(-22, 6.6, -13.8, 0, 0.95);
  light.add(-22, -10.4, 8, WARM, 0, 0.8);

  /* --------------------------------------------------------------- Bahnhof */
  g.q = 2;
  g.at(-12, 0, 41.6, 0, () => {
    const brick = 0xa8553d, trim = 0xe0d0b2;
    g.box(17.4, 0.5, 4.2, 0, -0.18, 0, 0x837c74);
    for (const [x, w, h] of [[-5.9, 5, 3.6], [0, 6.6, 5], [5.9, 5, 3.6]] as const) {
      g.box(w, h, 3.7, x, 0.1, 0, brick);
      g.box(w + 0.16, 0.2, 3.86, x, h - 0.1, 0, trim);
      g.box(w + 0.1, 0.16, 3.8, x, 1.9, 0, trim);
      g.roof(w + 0.6, 1.7, 4.4, x, h + 0.1, 0, 0x4c5560);
      g.roof(w + 0.45, 1.7, 4.1, x, h + 0.27, 0, SNOW);
    }
    g.box(1.5, 1.9, 0.14, 0, 0.1, -1.86, 0x5c3a26, { snow: 0 });
    g.box(1.5, 1.9, 0.14, 0, 0.1, 1.86, 0x5c3a26, { snow: 0 });
  });
  for (const x of [-19.2, -16.6, -14.2, -9.8, -7.4, -4.8]) for (const s of [-1, 1]) win(x, 1.25, 41.6 + s * 1.9, s > 0 ? 0 : Math.PI, 1.1, 1.15, SLOT.bahnhof, 2, rng(), KIND.regal);
  for (const x of [-13.8, -12, -10.2]) for (const s of [-1, 1]) win(x, 3.5, 41.6 + s * 1.9, s > 0 ? 0 : Math.PI, 0.9, 1.2, SLOT.bahnhof, 2, rng());
  clock(-12, 5.35, 43.95, 0, 0.62);
  clock(-12, 5.35, 39.25, Math.PI, 0.62);
  // Bahnsteig und Dach
  g.box(38, 0.42, 2.2, -12, -0.12, 45.55, 0x9b938a);
  g.box(38, 0.05, 0.18, -12, 0.3, 46.45, 0xe9e2d2, { snow: 0 });
  for (let x = -27; x <= 3; x += 5) {
    g.cyl(0.08, 0.1, 2.7, x, 0.3, 44.7, 0x33493f, {}, 6);
    g.beam([x, 2.6, 44.7], [x, 3, 46], 0.05, 0x33493f);
  }
  g.box(33, 0.12, 2.3, -12, 3, 45.3, 0x3f5b4f);
  g.box(32.8, 0.16, 2.2, -12, 3.12, 45.3, SNOW);
  for (let x = -25; x <= 1; x += 6.5) {
    g.box(1.5, 0.08, 0.42, x, 0.75, 44.75, WOOD);
    g.box(1.5, 0.4, 0.06, x, 0.85, 44.55, WOOD);
    for (const s of [-0.6, 0.6]) g.box(0.08, 0.45, 0.4, x + s, 0.3, 44.75, 0x2c2c30);
    g.ball(0.11, x + 2.4, 2.84, 45.3, WARM, { glow: 5, snow: 0 }, 6);
    light.add(x + 2.4, 45.6, 5, WARM, 2, 0.6);
  }
  const banner = sign('Frohe Weihnachten!', 7.4, 1, { bg: '#7d1f27', fg: '#ffe9bd', px: 128, lamp: 2.6 });
  banner.position.set(-12, 3.62, 46.42);
  group.add(banner);
  g.box(7.6, 1.16, 0.08, -12, 3.04, 46.34, 0x4a2a1c, { snow: 0.6 });
  const board = sign('Winterexpress\npünktlich', 2.6, 1, { bg: '#10243d', fg: '#ffe08a', border: '#d7dde6', px: 128 });
  board.position.set(-6.6, 2.3, 46.02);
  group.add(board);
  for (const [x, ry] of [[-28.5, 0], [4.5, 0]] as const) {
    const s = sign('Tellerrand', 2.6, 0.62, { bg: '#1c3f66', fg: '#ffffff' });
    s.position.set(x, 1.7, 45.1);
    s.rotation.y = ry;
    group.add(s);
    g.box(2.7, 0.7, 0.06, x, 1.35, 45.05, 0xe8e8e8, { snow: 0.4 });
    for (const k of [-1.1, 1.1]) g.cyl(0.05, 0.05, 1.5, x + k, 0.3, 45.03, 0x55585f, {}, 6);
  }

  /* --------------------------------------------- Güterhalle und Bauhof */
  const goodsZ = 55.3;
  g.box(28, 0.9, 2.7, -14, 0, goodsZ, 0x8d8478);
  g.box(28.1, 0.1, 2.8, -14, 0.88, goodsZ, 0x7b5c40, { snow: 0.7 });
  g.at(-24, 0.95, goodsZ, 0, () => {
    g.box(7, 2.6, 2.4, 0, 0, 0, 0x7c4a34);
    for (let x = -3.2; x <= 3.2; x += 0.64) g.box(0.07, 2.6, 2.48, x, 0, 0, 0x5e3727);
    g.roof(7.7, 1.2, 3.4, 0, 2.55, 0, 0x4c5560);
    g.roof(7.5, 1.2, 3.2, 0, 2.72, 0, SNOW);
    g.box(1.8, 1.9, 0.1, 0.6, 0, 1.24, 0xb08a52, { snow: 0 });
  });
  for (let i = 0; i < 20; i += 2) {
    const [x, y, z] = hallSlot(i);
    g.box(1.3, 0.06, 2.1, x, y - 0.06, z + 0.55, 0x9c7a50, { snow: 0 });
  }
  g.at(8.5, 0, 56.4, 0, () => {
    g.box(9, 3, 4.2, 0, 0, 0, 0xb9aa8c);
    g.box(9.5, 0.2, 4.7, 0, 3, 0, 0x4c5560);
    g.box(9.4, 0.22, 4.6, 0, 3.2, 0, SNOW);
    for (const x of [-3, 0, 3]) {
      g.box(2.3, 2.2, 0.1, x, 0, 2.12, 0x9b3b2f, { snow: 0 });
      for (const y of [0.55, 1.1, 1.65]) g.box(2.3, 0.05, 0.12, x, y, 2.13, 0x74291f, { snow: 0 });
    }
  });
  const yard = sign('Bauhof & Winterdienst', 5, 0.55, { bg: '#d08a2c', fg: '#1f1a14' });
  yard.position.set(8.5, 2.65, 58.56);
  group.add(yard);
  for (const x of [-6, -18, 12]) light.add(x, 58, 6, WARM, 2, 0.6);

  /* ----------------------------------------------------------- Laternen */
  const o = pose();
  const lamp = (x: number, z: number, ry: number, y = 0) => {
    const q = quarterAt(x, z);
    g.at(x, y, z, ry, () => {
      g.cyl(0.13, 0.18, 0.3, 0, 0, 0, 0x26332e, {}, 7);
      g.cyl(0.055, 0.075, 2.6, 0, 0.2, 0, 0x26332e, {}, 6);
      g.cyl(0.2, 0.13, 0.42, 0, 2.8, 0, 0xffd08a, { glow: 4.2, q, snow: 0 }, 6);
      g.cone(0.29, 0.24, 0, 3.22, 0, 0x26332e, {}, 6);
    });
    light.add(x + Math.sin(ry) * 0.7, z + Math.cos(ry) * 0.7, 7.2, WARM, q, 0.95);
  };
  for (const r of roads) {
    if (r.loop && !r.walks) continue;
    let k = 0;
    const far = ['see', 'wald', 'front', 'nord'].includes(r.id) ? 12 : 9.5;
    for (let s = 8.4; s < r.path.len - 7.5; s += far, k++) {
      const side = (k % 2 ? 1 : -1) as 1 | -1;
      r.path.at(s, o, side * (hasWalk(r, side) ? 2.62 : 2.9));
      if (r.id === 'front' && side < 0) continue;
      if (crossingDefs.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < 5) || (o.x > BRIDGE.x0 - 1 && o.x < BRIDGE.x1 + 1 && Math.abs(o.z - 8) < 5)) continue;
      lamp(o.x, o.z, Math.atan2(o.dz * side, -o.dx * side) + Math.PI);
    }
  }
  for (const [x, z] of [[61, -21.8], [68.6, -27.2], [59.9, -26]] as const) lamp(x, z, 1, heightAt(x, z));
  for (const [x, z] of [[80.4, 18.7], [85.6, 18.9]] as const) lamp(x, z, 0, heightAt(x, z));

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

  /* ------------------------------------------------------------- Brücke */
  g.q = 3;
  g.box(BRIDGE.x1 - BRIDGE.x0, 0.36, 7.8, (BRIDGE.x0 + BRIDGE.x1) / 2, -0.34, BRIDGE.z, 0x9a9187, { snow: 0.15 });
  g.box(BRIDGE.x1 - BRIDGE.x0, 0.05, 4.8, (BRIDGE.x0 + BRIDGE.x1) / 2, 0.0, BRIDGE.z, 0x3a3b41, { snow: 0.35 });
  for (const s of [-1, 1]) {
    g.box(BRIDGE.x1 - BRIDGE.x0 + 0.4, 0.75, 0.32, (BRIDGE.x0 + BRIDGE.x1) / 2, 0, BRIDGE.z + s * 3.95, 0xa39a8e);
    for (const x of [BRIDGE.x0, (BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.x1]) g.box(0.6, 1.15, 0.6, x, 0, BRIDGE.z + s * 3.95, 0x8d8478);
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

  /* --------------------------------------------------- Kapelle, Bergdorf */
  g.q = 4;
  const ky = heightAt(66.8, -25);
  g.at(66.8, ky, -25.2, 0, () => {
    g.box(3, 0.4, 4.4, 0, -0.25, 0, 0x837c74);
    g.box(2.7, 2.5, 4, 0, 0, 0, 0xefe6d2);
    g.roof(4.7, 1.9, 3.4, 0, 2.5, 0, 0x6b4a34, { ry: Math.PI / 2 });
    g.roof(4.5, 1.9, 3.2, 0, 2.67, 0, SNOW, { ry: Math.PI / 2 });
    g.box(1.1, 4.4, 1.1, 0, 0, 1.6, 0xefe6d2);
    g.cone(0.95, 2.1, 0, 4.4, 1.6, 0x7a3329, { ry: Math.PI / 4 }, 4);
    g.box(0.06, 0.6, 0.06, 0, 6.4, 1.6, 0xe2b64c, { snow: 0 });
    g.box(0.34, 0.06, 0.06, 0, 6.75, 1.6, 0xe2b64c, { snow: 0 });
    g.box(0.7, 1.3, 0.1, 0, 0, 2.16, 0x5c3a26, { snow: 0 });
  });
  for (const s of [-1, 1]) win(66.8 + s * 1.38, ky + 1.4, -25.6, (s * Math.PI) / 2, 0.6, 1.2, SLOT.kapelle, 4, 0.93, KIND.bogen);
  light.add(66.8, -21.8, 5, WARM, 4, 0.7);
  light.add(PLATEAU.x, PLATEAU.z, 11, WARM, 4, 0.3);

  /* ----------------------------------------------------------- Sternwarte */
  const oy = PEAK.y;
  const dome = new THREE.Group();
  g.at(86.4, oy, -45.4, 0, () => {
    g.cyl(2.5, 2.7, 0.6, 0, -0.35, 0, 0x7a746e, {}, 16);
    g.cyl(2.2, 2.3, 2.3, 0, 0.1, 0, 0xe8e2d6, {}, 16);
    g.torus(2.25, 0.12, 0, 2.4, 0, 0x4c5560, { rx: Math.PI / 2 });
    g.box(3.4, 2, 2.4, -3, 0, 0.6, 0xe8e2d6);
    g.box(3.7, 0.2, 2.7, -3, 2, 0.6, 0x4c5560);
    g.box(3.6, 0.2, 2.6, -3, 2.15, 0.6, SNOW);
    g.box(0.8, 1.5, 0.1, -3, 0, 1.82, 0x31506e, { snow: 0 });
  });
  win(82.5, oy + 1.15, -43.58, 0, 0.7, 0.8, SLOT.sonst, 4, 0.7, KIND.regal);
  const dg = new Geo();
  dg.q = 4;
  // Kuppel mit Spalt nach vorn (+z)
  const shell = new THREE.SphereGeometry(1, 30, 12, Math.PI * 0.5 + 0.24, TAU - 0.48, 0, Math.PI / 2).toNonIndexed();
  dg.add(shell, 0, 0, 0, 2.2, 2.2, 2.2, 0xcfd6dd, { snow: 0.55 });
  dome.add(dg.mesh(domeMat()));
  const tg = new Geo();
  tg.snow = 0;
  tg.cyl(0.42, 0.34, 3.3, 0, -0.9, 0, 0x2f4a63, { rx: 0 }, 14);
  tg.cyl(0.47, 0.47, 0.28, 0, 2.2, 0, 0xe2b64c, {}, 14);
  tg.cyl(0.38, 0.38, 0.03, 0, 2.47, 0, 0x9fd8ff, { glow: -0.9 }, 14);
  const tube = tg.mesh(matStatic);
  tube.position.y = 0.5;
  dome.add(tube);
  dome.position.set(86.4, oy + 2.4, -45.4);
  group.add(dome);
  light.add(84, -42.6, 6, 0xffc888, 4, 0.45);

  /* --------------------------------------------------------------- Ruine */
  g.at(RUIN.x, heightAt(RUIN.x, RUIN.z) - 0.2, RUIN.z, 0.4, () => {
    const st = 0x87807a;
    g.cyl(2, 2.3, 7, -3.4, 0, -1.6, st, {}, 12);
    for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) g.box(0.7, 0.8, 0.5, -3.4 + Math.cos((i / 8) * TAU) * 1.8, 7, -1.6 + Math.sin((i / 8) * TAU) * 1.8, st, { ry: -(i / 8) * TAU + Math.PI / 2 });
    for (let i = 0; i < 9; i++) g.box(1.1, 3.4 - Math.abs(i - 2) * 0.42 + (i % 3) * 0.3, 0.7, -1.4 + i * 1.05, 0, -2.6, i % 2 ? st : 0x7a736d);
    for (let i = 0; i < 6; i++) g.box(0.7, 2.6 - i * 0.32 + (i % 2) * 0.4, 1.1, 7.6, 0, -2 + i * 1.05, i % 2 ? st : 0x7a736d);
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      g.box(0.5, 0.55, 0.8, 1.5 + Math.cos(a) * 1.4, 1.9 + Math.sin(a) * 1.4, 3, st, { rz: a - Math.PI / 2 });
    }
    for (const s of [-1, 1]) g.box(0.6, 2, 0.8, 1.5 + s * 1.45, 0, 3, st);
    for (let i = 0; i < 12; i++) g.box(0.4 + rng() * 0.5, 0.3 + rng() * 0.3, 0.5, -1 + rng() * 9, 0, -1 + rng() * 5, st, { ry: rng() * 3, rz: rng() * 0.5 });
    // Lagerfeuer brennt auch ohne Netz
    for (let i = 0; i < 5; i++) g.cyl(0.07, 0.07, 0.9, 3.6 + Math.cos(i * 1.26) * 0.2, 0.05, 0.2 + Math.sin(i * 1.26) * 0.2, 0x4a3222, { rz: 0.9, ry: i * 1.26, snow: 0 }, 5);
    g.cone(0.28, 0.75, 3.6, 0.1, 0.2, 0xff8a2c, { glow: -3, snow: 0 }, 6);
  });
  fire.push(light.add(RUIN.x + 3.4, RUIN.z - 1.2, 6, 0xff8a3c, -1, 0.9));

  /* ----------------------------------------------- Pinzette als Denkmal */
  const [px, pz] = TWEEZERS;
  const steel = 0xb9c2cb;
  g.snow = 0.5;
  g.at(px, 0, pz, -0.35, () => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.12, -0.3, 0], [s * 0.72, 4.6, 0], 0.16, steel);
      g.beam([s * 0.72, 4.6, 0], [s * 0.2, 9.4, 0], 0.19, steel);
      for (let i = 0; i < 6; i++) g.box(0.1, 0.09, 0.5, s * (0.74 + i * 0.01) + s * 0.1, 3 + i * 0.26, 0, 0x8c969f, { rz: -s * 0.1 });
      g.box(0.14, 9.6, 0.5, s * 0.5, 0, 0, steel, { rz: s * 0.012, sy: 0.02 });
    }
    g.box(0.75, 0.6, 0.5, 0, 9.1, 0, steel);
    g.ball(0.8, 0, 0.05, 0, 0xe6edf6, { sy: 0.4 });
  });
  g.snow = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, R = 2.3;
    const p = [px + Math.cos(a) * R, 0.72, pz + Math.sin(a) * R], q = [px + Math.cos(b) * R, 0.72, pz + Math.sin(b) * R], m = [(p[0]! + q[0]!) / 2, 0.52, (p[2]! + q[2]!) / 2];
    g.cyl(0.05, 0.07, 0.8, p[0]!, 0, p[2]!, 0xe2b64c, {}, 6);
    g.beam(p, m, 0.035, 0xa8242c, { snow: 0 });
    g.beam(m, q, 0.035, 0xa8242c, { snow: 0 });
  }
  const plaque = sign('DAS GROSSE DING\nHerkunft unbekannt. Nicht anfassen.', 2.6, 0.7, { bg: '#5a4a2a', px: 150 });
  plaque.position.set(px + 3.4, 0.95, pz + 1.7);
  plaque.rotation.set(-0.35, 0, 0, 'YXZ');
  group.add(plaque);
  g.box(2.7, 0.8, 0.06, px + 3.4, 0.55, pz + 1.63, 0x4a3a22, { rx: -0.35, snow: 0.3 });
  for (const s of [-1, 1]) g.cyl(0.05, 0.05, 0.7, px + 3.4 + s, 0, pz + 1.6, 0x4a3a22, {}, 5);
  light.add(px, pz, 5.4, 0xcfe0ff, 2, 0.8);

  /* -------------------------------------------------------- Schrebergärten */
  g.q = 2;
  for (let i = 0; i < 4; i++) {
    const x = -23.5 + i * 7 + (i > 1 ? 0.5 : 0), z = 70.6;
    if (x > -3) continue;
    garden(g, x, z, i, rng, light);
  }
  for (const [x, i] of [[19, 4], [26, 5], [33, 6], [40, 7]] as const) garden(g, x, 70.6, i, rng, light);

  /* --------------------------------------------- Wegweiser und Bänke */
  for (const [x, z, t] of [[-15.6, -4.4, 'Markt ◀  ▶ Kirche'], [54.4, 12.6, 'See ▶'], [-64, 9.2, '◀ Winterwald']] as const) {
    g.cyl(0.05, 0.06, 1.7, x, 0, z, 0x55402c, {}, 6);
    const s = sign(t, 1.8, 0.36, { bg: '#e9d9b4', fg: '#3a2a1c', border: '#6b4a30', px: 120 });
    s.position.set(x, 1.55, z + 0.08);
    group.add(s);
    // Rückwand, sonst ist die Tafel von hinten unsichtbar
    g.box(1.84, 0.4, 0.04, x, 1.35, z + 0.05, 0x8a6a48, { snow: 0.5 });
  }
  for (const n of [poi['gärten']!, poi.schneemann!]) {
    const w = walk[n]!;
    g.box(1.5, 0.08, 0.45, w.x + 2.2, 0.42, w.z + 0.3, WOOD);
    for (const s of [-0.6, 0.6]) g.box(0.08, 0.42, 0.4, w.x + 2.2 + s, 0, w.z + 0.3, 0x2c2c30);
  }
  group.add(g.mesh(matStatic));
  const club = houses.find((h) => h.role === 'club')!;
  const windows = new Windows(wins);
  group.add(windows.mesh);
  return { group, windows, smokes, bars, signals, dome, tube, banner, board, clubTable: new THREE.Vector3(club.x, club.y + 2.3, club.z), clockHands };
}

export const houseLights: ReturnType<LightMap['add']>[] = [];
export const fire: ReturnType<LightMap['add']>[] = [];

const dcShutter = (s: number): number => [0x4f6b52, 0x7a3a33, 0x3f5a73, 0x6e5233][Math.floor(((s * 7.7) % 1) * 4)]!;

function domeMat(): THREE.Material {
  const m = matStatic.clone();
  m.onBeforeCompile = matStatic.onBeforeCompile;
  m.customProgramCacheKey = matStatic.customProgramCacheKey;
  m.side = THREE.DoubleSide;
  return m;
}

function garden(g: Geo, x: number, z: number, i: number, rng: () => number, light: LightMap): void {
  const W = 6, D = 7;
  const fence = [0xe9e2d2, 0x8a6a48, 0x6f8f7a, 0xb0574a][i % 4]!;
  for (let u = -W / 2; u <= W / 2 + 0.01; u += 0.4) {
    if (Math.abs(u) > 0.7) g.box(0.12, 0.62, 0.05, x + u, 0, z - D / 2, fence);
    g.box(0.12, 0.62, 0.05, x + u, 0, z + D / 2, fence);
  }
  for (let v = -D / 2; v <= D / 2; v += 0.4) for (const s of [-1, 1]) g.box(0.05, 0.62, 0.12, x + (s * W) / 2, 0, z + v, fence);
  g.at(x + (i % 2 ? 1.2 : -1.2), 0, z + 1.4, i % 2 ? -0.1 : 0.12, () => {
    const c = [0x9b4f3b, 0x4f7a6a, 0xc79a4a, 0x5a7fa0][i % 4]!;
    g.box(2.5, 1.7, 2.1, 0, 0, 0, c);
    g.roof(2.9, 0.9, 2.7, 0, 1.7, 0, 0x5a4a4a);
    g.roof(2.8, 0.9, 2.5, 0, 1.86, 0, SNOW);
    g.box(0.62, 1.25, 0.06, 0.5, 0, -1.07, 0xe9e2d2, { snow: 0 });
    g.box(0.6, 0.5, 0.06, -0.55, 0.75, -1.07, 0xffc36b, { glow: i % 3 ? 1.4 : 0.02, snow: 0 });
    g.box(0.6, 0.5, 0.06, 0, 0.75, 1.07, 0xffc36b, { glow: i % 3 ? 1.4 : 0.02, snow: 0 });
  });
  // Beete, Kohl, Gewächshaus, Zwerg
  const bx = x + (i % 2 ? -1.5 : 1.5);
  g.box(1.6, 0.18, 3.2, bx, 0, z - 0.6, 0x4a3626);
  for (let k = 0; k < 8; k++) g.ball(0.17, bx - 0.4 + (k % 2) * 0.8, 0.25, z - 1.8 + Math.floor(k / 2) * 0.75, [0x5d7f52, 0x6b5a7c][i % 2]!, { sy: 0.75 }, 7);
  g.cone(0.13, 0.42, x + (i % 2 ? 2.4 : -2.4), 0.28, z - 2.6, [0xc23a35, 0x31608a][i % 2]!, { snow: 0.6 }, 7);
  g.ball(0.12, x + (i % 2 ? 2.4 : -2.4), 0.26, z - 2.6, 0xe8b48c, { snow: 0 }, 7);
  g.cyl(0.1, 0.14, 0.2, x + (i % 2 ? 2.4 : -2.4), 0, z - 2.6, 0x4f6b52, {}, 7);
  if (i % 3 === 0) {
    // kahler Apfelbaum mit vergessenem Apfel
    const tx = bx + 0.3, tz = z + 2.3;
    g.cyl(0.07, 0.12, 1.3, tx, 0, tz, 0x4a3a2e, {}, 6);
    for (let k = 0; k < 7; k++) g.beam([tx, 0.8 + k * 0.08, tz], [tx + Math.cos(k * 2.4) * 0.9, 1.7 + rng() * 0.6, tz + Math.sin(k * 2.4) * 0.9], 0.035, 0x4a3a2e);
    g.ball(0.09, tx + 0.7, 1.55, tz, 0xc23a35, { snow: 0.5 }, 7);
  }
  if (i % 3) light.add(x, z - 0.4, 3.6, WARM, 2, 0.5);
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
