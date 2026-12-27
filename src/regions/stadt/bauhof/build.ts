import { hallSlot } from '../../../sim/parcels.ts';
import type { Scene } from '../../contract.ts';
import { SNOW, WARM } from '../farben.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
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
    site.sign({ text: 'Bauhof & Winterdienst', w: 5, h: 0.55, o: { bg: '#d08a2c', fg: '#1f1a14' }, at: [8.5, 2.65, 58.56], ry: 0 });
    for (const x of [-6, -18, 12]) site.lamp({ x, z: 58, r: 6, color: WARM, power: 0.6 });
    return null;
  },
};
