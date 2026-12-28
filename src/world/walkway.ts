import { clamp } from '../core/math.ts';
import { walk } from './layout.ts';

const legs = walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).map((b, i) => [l.pts[i]!, b] as const)));
/** Abstand zur Mitte des nächsten Fußwegs. Wer etwas aufstellt, das in keinem Plan steht, hält damit die Wege frei. */
export const wayDist = (x: number, z: number): number => {
  let best = Infinity;
  for (const [[ax, az], [bx, bz]] of legs) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
