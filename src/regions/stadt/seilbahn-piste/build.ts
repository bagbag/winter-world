import * as THREE from 'three';
import { pose } from '../../../core/path.ts';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { heightAt, liftPath, skiPath } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { COLORS, MITTE, GIPFEL, TAL, cabinAt, ring } from './seil.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    const group = new THREE.Group();
    const steel = 0x5b6b72;

    // Talstation
    g.at(TAL.x, 0, TAL.z, 0, () => {
      g.box(6, 0.4, 5.4, 0, -0.1, 0, 0x837c74);
      g.box(5.6, 2.6, 2, 0, 0.2, 1.5, 0xb0603f);
      g.box(6.4, 0.22, 6, 0, 5, -0.2, 0x3f5b6c);
      g.box(6.3, 0.24, 5.9, 0, 5.2, -0.2, 0xe6edf6);
      for (const [x, z] of [[-2.8, -2.9], [2.8, -2.9], [-2.8, 2.4], [2.8, 2.4]] as const) g.box(0.28, 5, 0.28, x, 0, z, steel);
      g.box(5.6, 2.2, 0.16, 0, 2.8, 2.4, 0xd8cdb8);
      g.box(1, 1.6, 0.1, 0, 0.2, 2.53, 0x5c3a26, { snow: 0 });
      for (const x of [-1.8, 1.8]) g.box(1.3, 1, 0.08, x, 0.9, 2.52, 0xffc36b, { glow: 1.6, snow: 0 });
    });
    site.lamp({ x: TAL.x, z: 4.6, r: 5.5, color: 0xffb765, power: 0.7 });
    for (const [s, w] of [[MITTE, 4.6], [GIPFEL, 5]] as const)
      g.at(s.x, s.y, s.z, s === MITTE ? -0.15 : -0.7, () => {
        g.box(w, 1.5, 3.6, 0, -1.2, 0, 0x7a746e);
        g.box(w + 0.4, 0.22, 4, 0, 4.2, 0, 0x3f5b6c);
        g.box(w + 0.3, 0.24, 3.9, 0, 4.4, 0, 0xe6edf6);
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.24, 4.2, 0.24, (x * w) / 2.1, 0.2, z * 1.7, steel);
      });
    site.lamp({ x: MITTE.x, z: MITTE.z, r: 5, color: 0xffb765, power: 0.6 });
    site.lamp({ x: GIPFEL.x, z: GIPFEL.z, r: 5, color: 0xffb765, power: 0.6 });

    for (let i = 1; i < ring.length; i++) g.beam(ring[i - 1]!.toArray(), ring[i]!.toArray(), 0.045, 0x2b3035, { snow: 0 });
    // Stütze auf dem oberen Abschnitt
    for (const t of [0.42, 0.74]) {
      const x = MITTE.x + (GIPFEL.x - MITTE.x) * t, z = MITTE.z + (GIPFEL.z - MITTE.z) * t, y0 = heightAt(x, z), y1 = MITTE.y + 3.9 + (GIPFEL.y - MITTE.y) * t - Math.sin(t * Math.PI) * 1.6;
      if (y1 - y0 < 1) continue;
      g.cyl(0.18, 0.4, y1 - y0 + 0.5, x, y0 - 0.6, z, steel, {}, 8);
      g.at(x, y1 - 0.12, z, Math.atan2(GIPFEL.x - MITTE.x, GIPFEL.z - MITTE.z), () => g.box(3.5, 0.2, 0.3, 0, 0, 0, steel));
    }
    const gondolas = COLORS.map((c) => {
      const k = new Geo();
      k.q = site.q;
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
    site.lamp({ x: 102, z: -2.4, r: 5, color: 0xffb765, power: 0.8 });
    // Slalomstangen und Flutlicht
    for (let s = 6, k = 0; s < skiPath.len - 5; s += 4.19, k++) {
      skiPath.at(s, o, (k % 2 ? 1 : -1) * 0.1);
      const x = o.x - o.dz * (k % 2 ? 2.7 : -2.7), z = o.z + o.dx * (k % 2 ? 2.7 : -2.7), y = heightAt(x, z);
      g.cyl(0.035, 0.035, 1, x, y - 0.1, z, k % 2 ? 0xc23a35 : 0x2f63a0, { snow: 0 }, 5);
      g.box(0.36, 0.24, 0.03, x + 0.18, y + 0.62, z, k % 2 ? 0xc23a35 : 0x2f63a0, { snow: 0 });
    }

    const p = new THREE.Vector3(), m = new THREE.Matrix4(), n = holders.count, L = liftPath.len;
    return {
      group,
      update: (w) => {
        gondolas.forEach((c, i) => {
          c.rotation.y = cabinAt(w, i, p);
          c.position.copy(p);
          c.rotation.z = Math.sin(w.time * 0.9 + i) * 0.02 * w.power.level[site.q]!;
        });
        for (let i = 0; i < n; i++) {
          const d = (w.cable + (i * L * 2) / n) % (L * 2), down = d > L;
          liftPath.at(down ? L * 2 - d : d, o);
          m.makeRotationY(Math.atan2(o.dx, o.dz)).setPosition(o.x + (down ? 1.1 : 0), heightAt(o.x, o.z) + 2.72, o.z);
          holders.setMatrixAt(i, m);
        }
        holders.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
