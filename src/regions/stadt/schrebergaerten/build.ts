import type { Scene, Site } from '../../contract.ts';
import { SNOW, WARM } from '../farben.ts';

export const scene: Scene = {
  build: (site) => {
    for (const [x, i] of [[-23.5, 0], [-16.5, 1], [-9, 2], [19, 4], [26, 5], [33, 6], [40, 7]] as const) garden(site, x, 70.6, i);
    return null;
  },
};

function garden(site: Site, x: number, z: number, i: number): void {
  const g = site.g, rng = site.rng;
  const W = 6, D = 7;
  const fence = [0xe9e2d2, 0x8a6a48, 0x6f8f7a, 0xb0574a][i % 4]!;
  for (let u = -W / 2; u <= W / 2 + 0.01; u += 0.4) {
    if (Math.abs(u) > 0.7) g.box(0.12, 0.62, 0.05, x + u, 0, z - D / 2, fence);
    g.box(0.12, 0.62, 0.05, x + u, 0, z + D / 2, fence);
  }
  for (let v = -D / 2; v <= D / 2; v += 0.4) for (const s of [-1, 1]) g.box(0.05, 0.62, 0.12, x + (s * W) / 2, 0, z + v, fence);
  g.at(x + (i % 2 ? 1.2 : -1.2), 0, z + 1.4, i % 2 ? -0.1 : 0.12, () => {
    const c = [0x9b4f3b, 0x4f7a6a, 0xc79a4a, 0x5a7fa0][i % 4]!;
    g.box(2.5, 1.7, 2.1, 0, 0, 0, c);
    g.roof(2.9, 0.9, 2.7, 0, 1.7, 0, 0x5a4a4a);
    g.roof(2.8, 0.9, 2.5, 0, 1.86, 0, SNOW);
    g.box(0.62, 1.25, 0.06, 0.5, 0, -1.07, 0xe9e2d2, { snow: 0 });
    g.box(0.6, 0.5, 0.06, -0.55, 0.75, -1.07, 0xffc36b, { glow: i % 3 ? 1.4 : 0.02, snow: 0 });
    g.box(0.6, 0.5, 0.06, 0, 0.75, 1.07, 0xffc36b, { glow: i % 3 ? 1.4 : 0.02, snow: 0 });
  });
  // Beete, Kohl, Gewächshaus, Zwerg
  const bx = x + (i % 2 ? -1.5 : 1.5);
  g.box(1.6, 0.18, 3.2, bx, 0, z - 0.6, 0x4a3626);
  for (let k = 0; k < 8; k++) g.ball(0.17, bx - 0.4 + (k % 2) * 0.8, 0.25, z - 1.8 + Math.floor(k / 2) * 0.75, [0x5d7f52, 0x6b5a7c][i % 2]!, { sy: 0.75 }, 7);
  g.cone(0.13, 0.42, x + (i % 2 ? 2.4 : -2.4), 0.28, z - 2.6, [0xc23a35, 0x31608a][i % 2]!, { snow: 0.6 }, 7);
  g.ball(0.12, x + (i % 2 ? 2.4 : -2.4), 0.26, z - 2.6, 0xe8b48c, { snow: 0 }, 7);
  g.cyl(0.1, 0.14, 0.2, x + (i % 2 ? 2.4 : -2.4), 0, z - 2.6, 0x4f6b52, {}, 7);
  if (i % 3 === 0) {
    // kahler Apfelbaum mit vergessenem Apfel
    const tx = bx + 0.3, tz = z + 2.3;
    g.cyl(0.07, 0.12, 1.3, tx, 0, tz, 0x4a3a2e, {}, 6);
    for (let k = 0; k < 7; k++) g.beam([tx, 0.8 + k * 0.08, tz], [tx + Math.cos(k * 2.4) * 0.9, 1.7 + rng() * 0.6, tz + Math.sin(k * 2.4) * 0.9], 0.035, 0x4a3a2e);
    g.ball(0.09, tx + 0.7, 1.55, tz, 0xc23a35, { snow: 0.5 }, 7);
  }
  if (i % 3) site.lamp({ x, z: z - 0.4, r: 3.6, color: WARM, power: 0.5 });
}
