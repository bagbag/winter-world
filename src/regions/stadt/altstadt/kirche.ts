import { Clock } from '../../../view/clock.ts';
import { KIND } from '../../../view/windows.ts';
import type { Level, Site } from '../../contract.ts';
import { facing } from '../../place.ts';
import { SNOW, WARM } from '../farben.ts';

const open: Level = (w) => (w.hour > 15.5 || w.hour < 1 ? 1 : 0);

/** Steht im Netz der Nordstadt. */
export function church(site: Site): Clock {
  const g = site.g, wall = 0xd8cdb8;
  g.q = 0;
  g.at(-22, 0, -21, 0, () => {
    g.box(7.4, 0.5, 14.4, 0, -0.15, -1, 0x837c74);
    g.box(7, 6, 11, 0, 0.1, -2.2, wall, { glow: 0.07 });
    g.roof(11.6, 5, 8, 0, 6.05, -2.2, 0x5a4a4a, { ry: Math.PI / 2 });
    g.roof(11.2, 4.95, 7.6, 0, 6.25, -2.2, SNOW, { ry: Math.PI / 2 });
    g.cyl(2.6, 2.6, 5.6, 0, 0.1, -7.6, wall, {}, 8);
    g.cone(3, 3.4, 0, 5.7, -7.6, SNOW, {}, 8);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      g.box(0.5, 4.6, 0.6, s * 3.65, 0.1, 2 - i * 2.8, 0xb8ab95);
      g.box(0.6, 0.12, 0.7, s * 3.68, 4.7, 2 - i * 2.8, SNOW);
    }
    // Turm
    g.box(3.9, 11.5, 3.9, 0, 0.1, 5.2, wall, { glow: 0.13 });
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
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) site.window({ m: facing(-22 + s * 3.54, 3.2, -20.4 - i * 2.8, (s * Math.PI) / 2), w: 1, h: 2.9, kind: KIND.bogen }, open);
  site.lamp({ x: -22, z: -10.4, r: 8, color: WARM, power: 0.8, q: 0 });
  g.q = site.q;
  return new Clock(-22, 6.6, -13.8, 0, 0.95, 0);
}
