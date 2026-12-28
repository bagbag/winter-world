import { pose } from '../core/path.ts';
import { BRIDGE, crossingDefs, hasWalk, heightAt, roads } from './layout.ts';

export type Lamp = { readonly x: number; readonly y: number; readonly z: number; /** Dorthin leuchtet sie */ readonly ry: number };

/** Straßenlaternen der Stadt. `regions/stadt/build.ts` baut sie, und wer zu Fuß geht, weicht ihnen aus (`built` in sim/meet.ts). */
export const lamps: readonly Lamp[] = [
  ...roads.filter((r) => !r.loop || r.walks).flatMap((r) => {
    const out: Lamp[] = [], far = ['see', 'wald', 'front', 'nord'].includes(r.id) ? 12 : 9.5;
    for (let s = 8.4, k = 0; s < r.path.len - 7.5; s += far, k++) {
      const side = (k % 2 ? 1 : -1) as 1 | -1, o = r.path.at(s, pose(), side * (hasWalk(r, side) ? 2.62 : 2.9));
      if (r.id === 'front' && side < 0) continue;
      if (crossingDefs.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < 5) || (o.x > BRIDGE.x0 - 1 && o.x < BRIDGE.x1 + 1 && Math.abs(o.z - 8) < 5)) continue;
      out.push({ x: o.x, y: 0, z: o.z, ry: Math.atan2(o.dz * side, -o.dx * side) + Math.PI });
    }
    return out;
  }),
  ...([[61, -21.8, 1], [68.6, -27.2, 1], [59.9, -26, 1], [80.4, 18.7, 0], [85.6, 18.9, 0]] as const).map(([x, z, ry]) => ({ x, y: heightAt(x, z), z, ry })),
];
