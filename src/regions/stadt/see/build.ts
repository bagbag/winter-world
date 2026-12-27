import { TAU } from '../../../core/math.ts';
import { deep, whale } from '../../../view/ground.ts';
import { LAKE, lakeDist } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    // Eisloch, Hocker und Laterne des Anglers
    g.cyl(0.62, 0.62, 0.05, 61.6, LAKE.y - 0.02, 39.5, 0x0b1a22, { snow: 0 }, 14);
    g.torus(0.66, 0.09, 61.6, LAKE.y + 0.02, 39.5, 0xe4ebf5, { rx: Math.PI / 2 });
    g.cyl(0.2, 0.2, 0.34, 60.6, LAKE.y, 38.6, 0x6b4a30, {}, 8);
    g.beam([60.95, LAKE.y + 0.62, 38.95], [61.5, LAKE.y + 1.1, 39.4], 0.02, 0x3a2a1c);
    g.beam([61.5, LAKE.y + 1.1, 39.4], [61.6, LAKE.y, 39.5], 0.007, 0xdddddd, { snow: 0 });
    g.cyl(0.1, 0.12, 0.24, 60.1, LAKE.y, 39.3, 0xffb765, { glow: -2.6, snow: 0 }, 6);
    site.lamp({ x: 60.4, z: 39, r: 4, color: 0xffa850, power: 0.7, q: -1 });
    g.cyl(0.18, 0.15, 0.3, 59.9, LAKE.y, 38.2, 0x5a7fa0, {}, 9);
    // Schilfrand am See
    for (let i = 0; i < 90; i++) {
      const a = site.rng() * TAU;
      let r = 0.9;
      while (lakeDist(LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.z + Math.sin(a) * LAKE.rz * r) < 1) r += 0.01;
      const x = LAKE.x + Math.cos(a) * LAKE.rx * r, z = LAKE.z + Math.sin(a) * LAKE.rz * r;
      if (Math.hypot(x - 83, z - 20) < 4) continue;
      g.cyl(0.018, 0.03, 0.9 + site.rng() * 0.5, x, -0.3, z, 0x9a8455, { rz: (site.rng() - 0.5) * 0.3 }, 4);
      if (i % 2) g.cyl(0.05, 0.05, 0.22, x, 0.6, z, 0x5a3d28, {}, 5);
    }
    return {
      // Etwas Großes unter dem Eis
      update: (w) => {
        deep.value = w.events.deep;
        const a = w.time * 0.085;
        whale.value.set(LAKE.x + Math.cos(a) * 10.5, LAKE.z + Math.sin(a) * 5.6, Math.atan2(Math.cos(a) * 5.6, -Math.sin(a) * 10.5), 0);
      },
    };
  },
};
