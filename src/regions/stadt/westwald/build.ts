import * as THREE from 'three';
import type { Beast } from '../../../view/folk/beasts.ts';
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
    // Rehe: Wege, Fressen und Horchen bestimmt die Simulation. Zwei der vier tragen ein Geweih.
    const beasts = [0, 1, 2, 3].map((i): Beast => ({ kind: i % 2 ? 'reh' : 'hirsch', x: 0, y: 0, z: 0, heading: 0, pose: 'steh', alpha: 0, seed: i / 4 }));

    return {
      group,
      beasts,
      update: (w) => {
        beasts.forEach((b, i) => {
          const d = w.people.wild.deer[i];
          if (!d) return;
          b.x = d.x;
          b.y = d.y;
          b.z = d.z;
          b.heading = d.heading;
          b.alpha = 1;
          b.pose = d.speed > 0.06 ? 'geh' : d.alert ? 'schau' : d.graze > 0.5 ? 'frisst' : 'steh';
        });
      },
    };
  },
};
