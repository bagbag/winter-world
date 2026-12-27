import * as THREE from 'three';
import { TAU, fbm, makeRng, noise2 } from '../core/math.ts';
import {
  HALF_X, HALF_Z, PEAK, PLATEAU, RUIN, WORKSHOP, heightAt, houses, inRect, lakeDist, liftPath, railMain, railTown, reserved, river, roads, skiPath, tunnels,
} from '../world/layout.ts';
import { brush } from './buildings.ts';
import { Geo } from './geo.ts';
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
  // Diese eine stünde genau vor der Alm. Sie fällt erst hier weg, damit alle anderen Bäume bleiben, wo sie sind.
  return out.filter((t) => Math.hypot(t.x - 71.7, t.z + 17.5) > 0.5);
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
