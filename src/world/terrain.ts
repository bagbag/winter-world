/** Gelände des ganzen Tisches als Höhenraster. Die Stadt behält ihr eigenes Raster und wird in ihren Grenzen immer dort gefragt. */
import { clamp, lerp, smooth } from '../core/math.ts';
import { raw } from '../regions/map.ts';
import { TABLE, builtFrom, joinRegions, landRoads, layWays, regionAt, ring } from './table/index.ts';
import { GRID, TOWN_GX, TOWN_GZ, TOWN_X, TOWN_Z, townHeightAt, townHeights } from './town.ts';

/** Halbe Tischmaße */
export const HALF_X = TABLE.x1, HALF_Z = TABLE.z1;
export const GX = (HALF_X * 2) / GRID + 1, GZ = (HALF_Z * 2) / GRID + 1;
/** Fertige Regionen. Ringsum liegt rohe Platte. */
export const built = builtFrom(raw);

// Wo eine gebaute Region anschließt, werden die Randhügel der Stadt abgetragen: für die Landstraße und das Ringgleis am Kragenknopf.
if (built.has('streichholzwald')) {
  const road = landRoads.find((r) => r.id === 'wald')!.path;
  for (let b = 0; b < TOWN_GZ; b++) for (let a = 0; a < 40; a++) {
    const x = a * GRID - TOWN_X, z = b * GRID - TOWN_Z, d = Math.min(road.nearest(x, z).d - 3.6, ring.nearest(x, z).d - 3), k = b * TOWN_GX + a;
    if (d < 9) townHeights[k] = lerp(0, townHeights[k]!, smooth(0, 9, d));
  }
}
const ways = layWays(joinRegions(townHeightAt, built), built);
/** Landstraßen mit Höhenprofil, Reihenfolge wie `landRoads` */
export const roadsAcross = ways.roads;
/** Höhe je Region, trennt an einer Kante die beiden Seiten */
export const regionHeight = ways.of;

export const heights = new Float32Array(GX * GZ);
for (let b = 0; b < GZ; b++) for (let a = 0; a < GX; a++) {
  const x = a * GRID - HALF_X, z = b * GRID - HALF_Z;
  heights[b * GX + a] = regionHeight(regionAt(x, z), x, z);
}
export function heightAt(x: number, z: number): number {
  if (Math.abs(x) <= TOWN_X && Math.abs(z) <= TOWN_Z) return townHeightAt(x, z);
  const fx = clamp((x + HALF_X) / GRID, 0, GX - 1.001), fz = clamp((z + HALF_Z) / GRID, 0, GZ - 1.001);
  const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, k = b * GX + a;
  return lerp(lerp(heights[k]!, heights[k + 1]!, u), lerp(heights[k + GX]!, heights[k + GX + 1]!, u), v);
}
