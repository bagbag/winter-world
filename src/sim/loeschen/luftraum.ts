import { clamp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { hölzer, landWald } from '../../world/wald.ts';
import { spitze } from '../streichholz.ts';
import type { World } from '../world.ts';

/** Ob von hier etwas gerade oder in steilem Bogen zum Kopf dieses Holzes kommt, bis auf `neben` heran: An keinem anderen Holz und keinem Baum geht es vorbei. */
export function obenFrei(w: World, [x, z]: XZ, i: number, neben = 0): boolean {
  const k = spitze(w, i), l = Math.hypot(k.x - x, k.z - z), u = 1 - neben / l, dx = (k.x - x) * u, dz = (k.z - z) * u;
  const nah = (q: { readonly x: number; readonly z: number }): number => { const v = clamp(((q.x - x) * dx + (q.z - z) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(x + dx * v - q.x, z + dz * v - q.z); };
  return !hölzer().some((h, n) => n !== i && nah(h) < 0.95) && !landWald().some((b) => b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && nah(b) < 0.5 + 1.3 * b.s);
}
