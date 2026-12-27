import { TAU } from '../../../core/math.ts';
import { RUIN, heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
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
      for (let i = 0; i < 12; i++) g.box(0.4 + site.rng() * 0.5, 0.3 + site.rng() * 0.3, 0.5, -1 + site.rng() * 9, 0, -1 + site.rng() * 5, st, { ry: site.rng() * 3, rz: site.rng() * 0.5 });
      // Lagerfeuer brennt auch ohne Netz
      for (let i = 0; i < 5; i++) g.cyl(0.07, 0.07, 0.9, 3.6 + Math.cos(i * 1.26) * 0.2, 0.05, 0.2 + Math.sin(i * 1.26) * 0.2, 0x4a3222, { rz: 0.9, ry: i * 1.26, snow: 0 }, 5);
      g.cone(0.28, 0.75, 3.6, 0.1, 0.2, 0xff8a2c, { glow: -3, snow: 0 }, 6);
    });
    const fire = site.lamp({ x: RUIN.x + 3.4, z: RUIN.z - 1.2, r: 6, color: 0xff8a3c, power: 0.9, q: -1 });
    return { update: (w) => void (fire.power = 0.75 + 0.12 * Math.sin(w.time * 5.1) + 0.08 * Math.sin(w.time * 8.3)) };
  },
};
