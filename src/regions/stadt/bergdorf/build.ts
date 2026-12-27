import { KIND } from '../../../view/windows.ts';
import { PLATEAU, heightAt } from '../../../world/layout.ts';
import type { Level, Scene } from '../../contract.ts';
import { facing } from '../../place.ts';
import { SNOW, WARM } from '../farben.ts';

const open: Level = (w) => (w.hour > 16 || w.hour < 7 ? 1 : 0);

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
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
    for (const s of [-1, 1]) site.window({ m: facing(66.8 + s * 1.38, ky + 1.4, -25.6, (s * Math.PI) / 2), w: 0.6, h: 1.2, kind: KIND.bogen }, open);
    site.lamp({ x: 66.8, z: -21.8, r: 5, color: WARM, power: 0.7 });
    site.lamp({ x: PLATEAU.x, z: PLATEAU.z, r: 11, color: WARM, power: 0.3 });
    return null;
  },
};
