import * as THREE from 'three';
import { damp } from '../../../core/math.ts';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    const group = new THREE.Group();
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
    site.lamp({ x: -68.4, z: 34, r: 6.5, color: 0xffb765, power: 0.85, q: -1 });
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

    return {
      group,
      update: (w, dt) => {
        const fox = w.people.fox;
        deer.forEach((d, i) => {
          const alert = fox.visible && Math.hypot(fox.x - d.position.x, fox.z - d.position.z) < 22;
          const graze = !alert && Math.sin(w.time * 0.16 + i * 2) > 0.1, head = d.children[1]!;
          head.rotation.x = damp(head.rotation.x, graze ? 1.5 : 0, 1.8, dt);
          head.rotation.y = damp(head.rotation.y, graze ? 0 : Math.sin(w.time * 0.3 + i) * 0.7, 2, dt);
        });
      },
    };
  },
};
