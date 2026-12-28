import { makeRng, noise2 } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { TOWN_X, TOWN_Z, heightAt } from '../../world/layout.ts';
import { SPECIES, type Growth } from '../flora/spread.ts';
import type { Keep } from '../flora/keep.ts';
import type { Geo } from '../geo.ts';
import { atLake, doorPaths, dune, fenceDrift, houseDrifts, roadBanks } from './drifts.ts';
import { drawPrints, drawRuts, layTrails, prints, type Trail } from './trails.ts';

/** Zäune der Schrebergärten, Lage wie in `regions/stadt/schrebergaerten/index.ts`: Mitte, Breite 6, Tiefe 7, Tor nach Norden */
const GARDENS: readonly number[] = [-23.5, -16.5, -9, 19, 26, 33, 40];
/** Rodelhänge: Burghügel und der Hang über dem See */
const SLEDS: readonly XZ[] = [[-74.5, -25], [-73.3, -26.2], [-88, -26.5], [-87.2, -25.2]];

/** Winterboden der Stadt. `base` ist von weitem zu sehen, `near` nur aus der Nähe. */
export function buildWinter(keep: Keep, w: Growth, base: Geo, near: Geo): { trails: Trail[] } {
  houseDrifts(base, keep);
  roadBanks(base, near, keep);
  doorPaths(near);
  for (const x of GARDENS) {
    const z = 70.6, n = z - 3.5, s = z + 3.5;
    fenceDrift(near, [x - 3, s], [x + 3, s], keep.ways);
    fenceDrift(near, [x - 3, n], [x + 3, n], keep.ways, [x, n]);
    for (const k of [-3, 3]) fenceDrift(near, [x + k, n], [x + k, s], keep.ways);
  }
  const trunks = w.trees.map((t) => ({ x: t.x, z: t.z, r: (SPECIES[t.kind] === 'jungfichte' ? 1.2 : 0.5) * t.s }));
  const solid = [...trunks, ...w.rocks.map((r) => ({ x: r.x, z: r.z, r: r.s * 1.1 })), ...w.bushes.map((b) => ({ x: b.x, z: b.z, r: b.s * 0.7 })), ...w.logs.map((l) => ({ x: l.x, z: l.z, r: l.len * 0.55 })), ...w.stumps.map((b) => ({ x: b.x, z: b.z, r: 0.5 })), ...w.hedges.flatMap(([a, b]) => Array.from({ length: 12 }, (_, i) => ({ x: a![0] + ((b![0] - a![0]) * i) / 11, z: a![1] + ((b![1] - a![1]) * i) / 11, r: 0.45 })))];
  const free = (x: number, z: number, pad = 0): boolean => solid.every((t) => Math.abs(t.x - x) > t.r + pad || Math.hypot(t.x - x, t.z - z) > t.r + pad);
  // Am Hang hebt sich eine Schneewelle als helle Scheibe ab, deshalb nur auf fast ebenem Boden
  const flat = (x: number, z: number, r: number): boolean => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(heightAt(x + a!, z + b!) - heightAt(x, z)) < r * 0.16);
  const rng = makeRng(91);
  for (let i = 0, n = 0; i < 1500 && n < 90; i++) {
    const x = rng.range(-TOWN_X, TOWN_X), z = rng.range(-TOWN_Z, TOWN_Z), len = rng.range(3, 7.5);
    if (atLake(x, z) || keep.all.at(x, z) < len * 0.36 + 0.6 || heightAt(x, z) > 9 || noise2(x * 0.1, z * 0.1 + 4) < 0.4 || !flat(x, z, len * 0.5) || !free(x, z, len * 0.3)) continue;
    dune(base, x, z, len, rng.range(0.1, 0.2), i);
    n++;
  }
  const trails = layTrails({ keep, free, sleds: SLEDS });
  drawPrints(near, prints(trails));
  drawRuts(near, trails);
  return { trails };
}
