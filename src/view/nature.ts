import * as THREE from 'three';
import { TAU, fbm, makeRng, noise2 } from '../core/math.ts';
import { pose } from '../core/path.ts';
import {
  HALF_X, HALF_Z, LAKE, PEAK, PLATEAU, RUIN, WORKSHOP, heightAt, houses, inRect, lakeDist, liftPath, railMain, railTown, reserved, river, roads, skiPath, tunnels,
} from '../world/layout.ts';
import { brush } from './buildings.ts';
import { Geo } from './geo.ts';
import type { LightMap } from './lightmap.ts';
import { matStatic } from './material.ts';

export type Tree = { x: number; z: number; s: number; kind: number; ry: number };

export function plantTrees(): Tree[] {
  const rng = makeRng(2024);
  const out: Tree[] = [];
  const cell = new Map<string, Tree[]>();
  const near = (x: number, z: number, d: number) => {
    const a = Math.floor(x / 4), b = Math.floor(z / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cell.get(`${a + i},${b + j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) < d) return true;
    return false;
  };
  const free = (x: number, z: number) => {
    if (Math.abs(x) > HALF_X - 1.6 || Math.abs(z) > HALF_Z - 1.6) return false;
    if (reserved.some((r) => inRect(r, x, z, 1))) return false;
    if (houses.some((h) => inRect(h, x, z, 1.5) || Math.hypot(x - h.door[0], z - h.door[1]) < 2.2)) return false;
    if (Math.abs(x + 12) < 17 && Math.abs(z - 5) < 12) return false;
    if (x > WORKSHOP.x0 - 1 && x < WORKSHOP.x1 + 1 && z > 53 && z < 61.4) return false;
    if (z > 66 && x > -30 && x < 44) return false;
    if (lakeDist(x, z) < 1.12) return false;
    if (Math.hypot(x - PLATEAU.x, z - PLATEAU.z) < 9.5 || Math.hypot(x - PEAK.x, z - PEAK.z) < 9) return false;
    if (Math.hypot(x - RUIN.x, z - RUIN.z) < 9.5) return false;
    if (Math.hypot(x + 71, z + 24) < 3 || Math.hypot(x + 66.5, z - 37) < 6.2) return false;
    for (const r of roads) if (r.path.nearest(x, z).d < (r.loop && !r.walks ? 5.6 : 4.9)) return false;
    const m = railMain.nearest(x, z);
    if (m.d < 4 && !tunnels.some(([a, b]) => m.s > a && m.s < b)) return false;
    if (z > 48 && z < 58 && x < 24 && x > -100) return false;
    if (railTown.nearest(x, z).d < 3.6 || river.nearest(x, z).d < 3) return false;
    return skiPath.nearest(x, z).d > 5 && liftPath.nearest(x, z).d > 2.6;
  };
  for (let i = 0; i < 9000 && out.length < 980; i++) {
    const x = rng.range(-HALF_X, HALF_X), z = rng.range(-HALF_Z, HALF_Z);
    const h = heightAt(x, z);
    const slope = Math.hypot(heightAt(x + 0.8, z) - heightAt(x - 0.8, z), heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) / 1.6;
    if (slope > 1.25 || h > 27) continue;
    const west = x < -58 && z < 44, north = z < -46;
    const density = west ? 0.95 : north ? 0.8 : x > 54 && z < 0 ? 0.55 * (1 - h / 34) : x > 50 ? 0.26 : 0.1;
    const clump = fbm(x * 0.05 + 40, z * 0.05, 3);
    if (rng() > density * (clump > 0.44 ? 1 : 0.22) || !free(x, z)) continue;
    const s = rng.range(0.7, 1.35) * (h > 15 ? 0.7 : 1) * (0.85 + noise2(x * 0.1, z * 0.1) * 0.4);
    if (near(x, z, 1.55 * s + 0.35)) continue;
    const t: Tree = { x, z, s, kind: x > -56 && x < 50 && z > -36 && z < 45 && rng() < 0.55 ? 2 : rng() < 0.7 ? 0 : 1, ry: rng() * TAU };
    out.push(t);
    const k = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    cell.set(k, [...(cell.get(k) ?? []), t]);
  }
  return out;
}

export function buildTrees(list: Tree[]): THREE.Group {
  const group = new THREE.Group();
  const shapes = [0, 1, 2].map((k) => {
    const g = new Geo();
    if (k < 2) {
      g.snow = 0.3;
      g.cyl(0.13, 0.2, 0.9, 0, -0.25, 0, 0x4f3625, {}, 6);
      const tiers = k ? 5 : 4;
      for (let i = 0; i < tiers; i++) {
        const t = i / tiers, r = (k ? 0.95 : 1.35) * (1 - t * 0.78), y = 0.42 + i * (k ? 0.86 : 0.8);
        const green = [0x1d4029, 0x22492f, 0x28523a, 0x2d5a41, 0x346349][i]!;
        g.add(brush(16, 0.26, green), 0, y, 0, r, 1.5 - t * 0.35, r, 0xffffff, { ry: i * 1.1 + k, snow: 0 });
      }
    } else {
      g.snow = 0.7;
      g.cyl(0.09, 0.16, 1.5, 0, -0.1, 0, 0x4b3b31, {}, 7);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, y = 1 + i * 0.13, l = 1.15 - i * 0.06;
        const e = [Math.cos(a) * l, y + 0.95, Math.sin(a) * l];
        g.beam([0, y, 0], e, 0.05, 0x4b3b31);
        for (const s of [-0.6, 0.5]) g.beam([e[0]! * 0.6, y + 0.57, e[2]! * 0.6], [Math.cos(a + s) * l * 1.05, y + 1.35, Math.sin(a + s) * l * 1.05], 0.028, 0x5a493d);
      }
      for (let i = 0; i < 10; i++) g.ball(0.17, Math.cos(i * 2.4) * (0.55 + (i % 3) * 0.24), 1.95 + (i % 4) * 0.18, Math.sin(i * 2.4) * (0.55 + (i % 3) * 0.24), 0xe4ebf5, { sy: 0.6 }, 6);
    }
    return g.build();
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  // In vier Feldern instanzieren: bessere Sichtprüfung
  for (let k = 0; k < 3; k++)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const l = list.filter((t) => t.kind === k && Math.sign(t.x || 1) === sx && Math.sign(t.z || 1) === sz);
        if (!l.length) continue;
        const im = new THREE.InstancedMesh(shapes[k]!, matStatic, l.length);
        l.forEach((t, i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, heightAt(t.x, t.z) - 0.05, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(t.s, t.s * (0.9 + ((i * 7) % 5) * 0.06), t.s))));
        im.castShadow = im.receiveShadow = true;
        im.computeBoundingSphere();
        group.add(im);
      }
  return group;
}

export type Mountain = { group: THREE.Group; gondolas: THREE.Group[]; cable: { at: (s: number, out: THREE.Vector3) => number; len: number }; holders: THREE.InstancedMesh; deer: THREE.Group[] };

/** Seilbahn, Lift, Wasserfall, Felsen, Rehe, Eisloch */
export function buildMountain(light: LightMap): Mountain {
  const group = new THREE.Group();
  const g = new Geo();
  g.q = 4;
  const rng = makeRng(63);
  const V = { x: 58, z: 0.4, y: 0 }, M = { x: 61.2, z: -16.6, y: heightAt(61.2, -16.6) }, T = { x: 80.4, z: -40.6, y: PEAK.y };
  const steel = 0x5b6b72;

  // Talstation
  g.at(V.x, 0, V.z, 0, () => {
    g.box(6, 0.4, 5.4, 0, -0.1, 0, 0x837c74);
    g.box(5.6, 2.6, 2, 0, 0.2, 1.5, 0xb0603f);
    g.box(6.4, 0.22, 6, 0, 5, -0.2, 0x3f5b6c);
    g.box(6.3, 0.24, 5.9, 0, 5.2, -0.2, 0xe6edf6);
    for (const [x, z] of [[-2.8, -2.9], [2.8, -2.9], [-2.8, 2.4], [2.8, 2.4]] as const) g.box(0.28, 5, 0.28, x, 0, z, steel);
    g.box(5.6, 2.2, 0.16, 0, 2.8, 2.4, 0xd8cdb8);
    g.box(1, 1.6, 0.1, 0, 0.2, 2.53, 0x5c3a26, { snow: 0 });
    for (const x of [-1.8, 1.8]) g.box(1.3, 1, 0.08, x, 0.9, 2.52, 0xffc36b, { glow: 1.6, q: 4, snow: 0 });
  });
  light.add(V.x, 4.6, 5.5, 0xffb765, 4, 0.7);
  for (const [s, w] of [[M, 4.6], [T, 5]] as const)
    g.at(s.x, s.y, s.z, s === M ? -0.15 : -0.7, () => {
      g.box(w, 1.5, 3.6, 0, -1.2, 0, 0x7a746e);
      g.box(w + 0.4, 0.22, 4, 0, 4.2, 0, 0x3f5b6c);
      g.box(w + 0.3, 0.24, 3.9, 0, 4.4, 0, 0xe6edf6);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.24, 4.2, 0.24, (x * w) / 2.1, 0.2, z * 1.7, steel);
    });
  light.add(M.x, M.z, 5, 0xffb765, 4, 0.6);
  light.add(T.x, T.z, 5, 0xffb765, 4, 0.6);

  // Seilführung: hoch auf einer Seite, herunter auf der anderen
  const stops = [new THREE.Vector3(V.x, 4.4, V.z), new THREE.Vector3(M.x, M.y + 3.9, M.z), new THREE.Vector3(T.x, T.y + 3.9, T.z)];
  const pts: THREE.Vector3[] = [];
  const HALF = 1.5;
  const lane = (side: number) => {
    const l: THREE.Vector3[] = [];
    for (let i = 0; i < 2; i++) {
      const a = stops[i]!, b = stops[i + 1]!;
      const d = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
      const n = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(HALF * side);
      for (let k = 0; k <= 30; k++) {
        const t = k / 30;
        l.push(a.clone().lerp(b, t).add(n).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * (i ? 1.6 : 0.7), 0)));
      }
    }
    return l;
  };
  const up = lane(1), down = lane(-1).reverse();
  const turn = (a: THREE.Vector3, b: THREE.Vector3, dir: THREE.Vector3) => {
    const c = a.clone().add(b).multiplyScalar(0.5), u = a.clone().sub(c);
    for (let k = 1; k < 10; k++) {
      const t = (k / 10) * Math.PI;
      pts.push(c.clone().addScaledVector(u, Math.cos(t)).addScaledVector(dir, Math.sin(t) * HALF));
    }
  };
  pts.push(...up);
  turn(up[up.length - 1]!, down[0]!, new THREE.Vector3().subVectors(stops[2]!, stops[1]!).setY(0).normalize());
  pts.push(...down);
  turn(down[down.length - 1]!, up[0]!, new THREE.Vector3().subVectors(stops[0]!, stops[1]!).setY(0).normalize());
  const cum = [0];
  const ring = [...pts, pts[0]!];
  for (let i = 1; i < ring.length; i++) cum.push(cum[i - 1]! + ring[i]!.distanceTo(ring[i - 1]!));
  const len = cum[cum.length - 1]!;
  const at = (s: number, out: THREE.Vector3): number => {
    s = ((s % len) + len) % len;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m]! <= s) lo = m;
      else hi = m;
    }
    const a = ring[lo]!, b = ring[hi]!;
    out.lerpVectors(a, b, (s - cum[lo]!) / Math.max(1e-6, cum[hi]! - cum[lo]!));
    return Math.atan2(b.x - a.x, b.z - a.z);
  };
  for (let i = 1; i < ring.length; i++) g.beam(ring[i - 1]!.toArray(), ring[i]!.toArray(), 0.045, 0x2b3035, { snow: 0 });
  // Stütze auf dem oberen Abschnitt
  for (const t of [0.42, 0.74]) {
    const x = M.x + (T.x - M.x) * t, z = M.z + (T.z - M.z) * t, y0 = heightAt(x, z), y1 = M.y + 3.9 + (T.y - M.y) * t - Math.sin(t * Math.PI) * 1.6;
    if (y1 - y0 < 1) continue;
    g.cyl(0.18, 0.4, y1 - y0 + 0.5, x, y0 - 0.6, z, steel, {}, 8);
    g.at(x, y1 - 0.12, z, Math.atan2(T.x - M.x, T.z - M.z), () => g.box(3.5, 0.2, 0.3, 0, 0, 0, steel));
  }
  const gondolas = [0xb5342f, 0xd9a83a, 0x31608a, 0x2f6b4a, 0xb5342f, 0xe4ddd0].map((c) => {
    const k = new Geo();
    k.q = 4;
    k.snow = 0.7;
    k.cyl(0.04, 0.04, 1.2, 0, -1.2, 0, 0x2b3035, { snow: 0 }, 5);
    k.box(1.15, 0.5, 1.35, 0, -2.55, 0, c, { snow: 0 });
    k.box(1.05, 0.62, 1.25, 0, -2.05, 0, 0xffd9a0, { glow: 0.9, snow: 0 });
    for (const x of [-0.53, 0.53]) for (const z of [-0.63, 0.63]) k.box(0.1, 0.66, 0.1, x, -2.07, z, c, { snow: 0 });
    k.box(1.25, 0.16, 1.45, 0, -1.43, 0, c);
    // zwei Fahrgäste
    k.ball(0.15, -0.2, -1.78, 0.1, 0xe8b48c, { snow: 0 }, 7);
    k.ball(0.17, -0.2, -1.66, 0.08, 0x31608a, { snow: 0, sy: 0.7 }, 7);
    k.ball(0.15, 0.24, -1.8, -0.2, 0xe8b48c, { snow: 0 }, 7);
    k.ball(0.17, 0.24, -1.68, -0.22, 0xb5342f, { snow: 0, sy: 0.7 }, 7);
    const o = new THREE.Group();
    o.add(k.mesh(matStatic));
    group.add(o);
    return o;
  });

  // Schlepplift
  const o = pose();
  for (let s = 0; s <= liftPath.len + 0.1; s += liftPath.len / 5) {
    liftPath.at(s, o);
    const y = heightAt(o.x, o.z);
    g.cyl(0.1, 0.16, 3.2, o.x + 0.95, y - 0.3, o.z, steel, {}, 7);
    g.at(o.x + 0.5, y + 2.8, o.z, Math.atan2(o.dx, o.dz), () => g.box(1.7, 0.12, 0.14, 0, 0, 0, steel));
  }
  let prev: number[] | null = null;
  for (let s = 0; s <= liftPath.len; s += 1) {
    liftPath.at(s, o);
    const p = [o.x, heightAt(o.x, o.z) + 2.75, o.z];
    if (prev) g.beam(prev, p, 0.025, 0x2b3035, { snow: 0 });
    prev = p;
  }
  const hg = new Geo();
  hg.snow = 0;
  hg.cyl(0.018, 0.018, 1.9, 0, -1.9, 0, 0x2b3035, {}, 4);
  hg.box(0.55, 0.05, 0.05, 0, -1.92, 0, 0xb5342f);
  const holders = new THREE.InstancedMesh(hg.build(), matStatic, 14);
  holders.frustumCulled = false;
  group.add(holders);

  // Skihütte
  g.at(105.3, heightAt(105.3, -2.4) - 0.1, -2.4, -Math.PI / 2, () => {
    g.box(4.2, 2.1, 3.6, 0, 0, 0, 0x7a5236);
    for (let y = 0.3; y < 2; y += 0.4) g.box(4.27, 0.07, 3.67, 0, y, 0, 0x55392a);
    g.roof(5, 1.7, 4.8, 0, 2.05, 0, 0x5a4a4a);
    g.roof(4.8, 1.7, 4.5, 0, 2.24, 0, 0xe6edf6);
    g.box(0.8, 1.4, 0.1, 0, 0, 1.82, 0x2f5a46, { snow: 0 });
    for (const s of [-1, 1]) g.box(0.8, 0.75, 0.08, s * 1.35, 0.75, 1.82, 0xffc36b, { glow: 1.6, snow: 0 });
    for (let k = 0; k < 9; k++) g.ball(0.06, -2.3 + k * 0.57, 2.02, 2.42, 0xffcf87, { glow: 3.5, snow: 0 }, 5);
    for (let k = 0; k < 4; k++) g.box(0.07, 1.5, 0.04, 2.3 + k * 0.14, 0, 1.6, [0xb5342f, 0x31608a][k % 2]!, { rz: 0.08, snow: 0 });
  });
  light.add(102, -2.4, 5, 0xffb765, 4, 0.8);
  // Slalomstangen und Flutlicht
  for (let s = 6, k = 0; s < skiPath.len - 5; s += 4.19, k++) {
    skiPath.at(s, o, (k % 2 ? 1 : -1) * 0.1);
    const x = o.x - o.dz * (k % 2 ? 2.7 : -2.7), z = o.z + o.dx * (k % 2 ? 2.7 : -2.7), y = heightAt(x, z);
    g.cyl(0.035, 0.035, 1, x, y - 0.1, z, k % 2 ? 0xc23a35 : 0x2f63a0, { snow: 0 }, 5);
    g.box(0.36, 0.24, 0.03, x + 0.18, y + 0.62, z, k % 2 ? 0xc23a35 : 0x2f63a0, { snow: 0 });
  }

  // Eingefrorener Wasserfall
  for (let i = 0; i < 46; i++) {
    const x = 73.2 + (rng() - 0.5) * 3.6, t = rng();
    const z = -14.4 + t * 2.6;
    const top = Math.max(0.6, heightAt(x, z - 1.1) + 0.35);
    const l = Math.min(top + 0.8, 1.6 + rng() * 5);
    g.cone(0.16 + rng() * 0.26, -l, x, top, z, [0xbfe0ee, 0xd8eef6, 0x9fcfe4][i % 3]!, { snow: 0.6 }, 7);
  }
  // Felsen
  for (let i = 0; i < 150; i++) {
    const x = rng.range(52, 118), z = rng.range(-72, 2), h = heightAt(x, z);
    if (h < 2.5 || skiPath.nearest(x, z).d < 4.6 || liftPath.nearest(x, z).d < 2.4 || Math.hypot(x - PLATEAU.x, z - PLATEAU.z) < 11 || Math.hypot(x - PEAK.x, z - PEAK.z) < 8) continue;
    const s = rng.range(0.4, 1.3);
    g.ball(s, x, h - s * 0.15, z, [0x6b6870, 0x7a7678, 0x5c5a63][i % 3]!, { sy: 0.8, sx: 1.2, ry: rng() * 3, rz: rng() * 0.6 }, 5);
  }
  // Eisloch, Hocker und Laterne des Anglers
  g.q = 3;
  g.cyl(0.62, 0.62, 0.05, 61.6, LAKE.y - 0.02, 39.5, 0x0b1a22, { snow: 0 }, 14);
  g.torus(0.66, 0.09, 61.6, LAKE.y + 0.02, 39.5, 0xe4ebf5, { rx: Math.PI / 2 });
  g.cyl(0.2, 0.2, 0.34, 60.6, LAKE.y, 38.6, 0x6b4a30, {}, 8);
  g.beam([60.95, LAKE.y + 0.62, 38.95], [61.5, LAKE.y + 1.1, 39.4], 0.02, 0x3a2a1c);
  g.beam([61.5, LAKE.y + 1.1, 39.4], [61.6, LAKE.y, 39.5], 0.007, 0xdddddd, { snow: 0 });
  g.cyl(0.1, 0.12, 0.24, 60.1, LAKE.y, 39.3, 0xffb765, { glow: -2.6, snow: 0 }, 6);
  light.add(60.4, 39, 4, 0xffa850, -1, 0.7);
  g.cyl(0.18, 0.15, 0.3, 59.9, LAKE.y, 38.2, 0x5a7fa0, {}, 9);
  // Fuchsbau
  g.ball(1.5, -71, heightAt(-71, -27.4), -27.4, 0xe4ebf5, { sy: 0.7 }, 12);
  g.ball(0.5, -71, heightAt(-71, -26.2) + 0.28, -26.15, 0x140d0a, { snow: 0, sz: 0.4 }, 10);
  // Futterkrippe auf der Lichtung
  g.at(-69.6, heightAt(-69.6, 33) - 0.1, 33, 0.5, () => {
    for (const s of [-1, 1]) {
      g.cyl(0.07, 0.08, 1.9, s * 1.1, 0, 0, 0x5b3d28, {}, 6);
      g.beam([s * 1.1, 0.5, 0], [s * 1.1, 1.2, 0.5], 0.05, 0x5b3d28);
      g.beam([s * 1.1, 0.5, 0], [s * 1.1, 1.2, -0.5], 0.05, 0x5b3d28);
    }
    g.roof(2.9, 0.7, 1.7, 0, 1.8, 0, 0x6b4a30);
    g.roof(2.8, 0.7, 1.55, 0, 1.94, 0, 0xe6edf6);
    g.ball(0.5, 0, 0.95, 0, 0xc9a85a, { sx: 2, sy: 0.6, snow: 0.2 }, 9);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.beam([-1 + i * 0.25, 0.5, 0], [-1 + i * 0.25, 1.2, s * 0.5], 0.018, 0x7a5236);
    g.cyl(0.11, 0.11, 0.22, 0.6, 1.5, 0.55, 0xffc070, { glow: -2.6, snow: 0 }, 6);
  });
  light.add(-68.4, 34, 6.5, 0xffb765, -1, 0.85);
  // Schilfrand am See
  for (let i = 0; i < 90; i++) {
    const a = rng() * TAU;
    let r = 0.9;
    while (lakeDist(LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.z + Math.sin(a) * LAKE.rz * r) < 1) r += 0.01;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * r, z = LAKE.z + Math.sin(a) * LAKE.rz * r;
    if (Math.hypot(x - 83, z - 20) < 4) continue;
    g.cyl(0.018, 0.03, 0.9 + rng() * 0.5, x, -0.3, z, 0x9a8455, { rz: (rng() - 0.5) * 0.3 }, 4);
    if (i % 2) g.cyl(0.05, 0.05, 0.22, x, 0.6, z, 0x5a3d28, {}, 5);
  }

  // Rehe
  const deer = ([[-66, 34, 0.4], [-68.4, 35.5, -0.9], [-88, 22, 2], [-97, -26, 1]] as const).map(([x, z, r], i) => {
    const d = new THREE.Group();
    const b = new Geo();
    b.snow = 0.4;
    const c = 0x8a5f3f;
    b.ball(0.3, 0, 0.85, 0, c, { sz: 1.75, sy: 0.95 }, 9);
    for (const sx of [-1, 1]) for (const sz of [-0.34, 0.36]) b.cyl(0.045, 0.03, 0.72, sx * 0.13, 0, sz, 0x6e4a30, { snow: 0 }, 5);
    b.ball(0.09, 0, 0.98, -0.5, 0xf2ece0, { snow: 0 }, 6);
    d.add(b.mesh(matStatic));
    const h = new Geo();
    h.snow = 0;
    h.cyl(0.08, 0.13, 0.55, 0, 0, 0.05, c, { rx: 0.35 }, 7);
    h.ball(0.12, 0, 0.6, 0.28, c, { sz: 1.6 }, 8);
    h.ball(0.04, 0, 0.57, 0.48, 0x201612, {}, 5);
    for (const s of [-1, 1]) {
      h.ball(0.06, s * 0.13, 0.72, 0.16, c, { sx: 1.5, sy: 0.7 }, 6);
      if (i % 2 === 0) {
        h.beam([s * 0.05, 0.7, 0.18], [s * 0.22, 1.08, 0.08], 0.018, 0xc9b48c);
        h.beam([s * 0.15, 0.92, 0.12], [s * 0.12, 1.12, 0.3], 0.014, 0xc9b48c);
      }
    }
    const head = h.mesh(matStatic);
    head.position.set(0, 0.95, 0.42);
    d.add(head);
    d.position.set(x, heightAt(x, z), z);
    d.rotation.y = r;
    group.add(d);
    return d;
  });

  group.add(g.mesh(matStatic));
  return { group, gondolas, cable: { at, len }, holders, deer };
}
