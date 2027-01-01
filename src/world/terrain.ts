/** Gelände des ganzen Tisches als Höhenraster. Die Stadt behält ihr eigenes Raster und wird in ihren Grenzen immer dort gefragt. */
import { clamp, lerp, smooth } from '../core/math.ts';
import { raw } from '../regions/map.ts';
import { Nearby, TABLE, builtFrom, joinRegions, landRoads, layWays, regionAt, ring } from './table/index.ts';
import { GRID, LINK_IN, LINK_OUT, TOWN_GX, TOWN_GZ, TOWN_X, TOWN_Z, townHeightAt, townHeights } from './town.ts';

/** Halbe Tischmaße */
export const HALF_X = TABLE.x1, HALF_Z = TABLE.z1;
export const GX = (HALF_X * 2) / GRID + 1, GZ = (HALF_Z * 2) / GRID + 1;
/** Fertige Regionen. Ringsum liegt rohe Platte. */
export const built = builtFrom(raw);

// Wo eine gebaute Region anschließt, werden die Randhügel der Stadt abgetragen: für die Landstraßen nach Westen und Osten und das Ringgleis am Kragenknopf.
for (const [region, id, a0, a1] of [['streichholzwald', 'wald', 0, 40], ['klemmenau', 'ost', TOWN_GX - 40, TOWN_GX]] as const) if (built.has(region)) {
  // Weiter als 12,6 neben der Straße und 12 neben dem Gleis bleibt alles, wie es ist.
  const road = new Nearby([landRoads.find((r) => r.id === id)!.path], 13), rail = new Nearby([ring], 13), hit = { d: 0, path: 0, i: 0 };
  const off = (way: Nearby, x: number, z: number): number => (way.find(x, z, hit) ? hit.d : Infinity);
  for (let b = 0; b < TOWN_GZ; b++) for (let a = a0; a < a1; a++) {
    const x = a * GRID - TOWN_X, z = b * GRID - TOWN_Z, d = Math.min(off(road, x, z) - 3.6, off(rail, x, z) - 3), k = b * TOWN_GX + a;
    if (d < 9) townHeights[k] = lerp(0, townHeights[k]!, smooth(0, 9, d));
  }
}
const ways = layWays(joinRegions(townHeightAt, built), built, [LINK_IN.path, LINK_OUT.path]);
/** Landstraßen mit Höhenprofil, Reihenfolge wie `landRoads` */
export const roadsAcross = ways.roads;
/** Höhe je Region, trennt an einer Kante die beiden Seiten */
export const regionHeight = ways.of;

/** Feld des Rasters, das auf einmal entsteht: 16 Maschen, die Randpunkte gehören beiden Nachbarn. */
const PATCH = 16, PX = Math.ceil(GX / PATCH), PZ = Math.ceil(GZ / PATCH);
let heights = new Float32Array(GX * GZ);
const done = new Uint8Array(PX * PZ);
/** Das Gelände entsteht erst, wo jemand fragt: Tests und die Simulation brauchen nur einen kleinen Teil des Tisches. */
function fill(p: number): void {
  if (done[p]) return;
  done[p] = 1;
  const a0 = (p % PX) * PATCH, b0 = Math.floor(p / PX) * PATCH;
  for (let b = b0; b <= Math.min(b0 + PATCH, GZ - 1); b++) for (let a = a0; a <= Math.min(a0 + PATCH, GX - 1); a++) {
    const x = a * GRID - HALF_X, z = b * GRID - HALF_Z;
    heights[b * GX + a] = regionHeight(regionAt(x, z), x, z);
  }
}
/** Das ganze Höhenraster, zeilenweise von Nordwest. Rechnet beim ersten Mal alles, was noch fehlt. */
export function allHeights(): Float32Array<ArrayBuffer> {
  for (let p = 0; p < done.length; p++) fill(p);
  return heights;
}
/** Setzt ein fertig gerechnetes Raster ein, siehe view/table/boden.ts. */
export function übernimmHöhen(fertig: Float32Array<ArrayBuffer>): void {
  heights = fertig;
  done.fill(1);
}
export function heightAt(x: number, z: number): number {
  if (Math.abs(x) <= TOWN_X && Math.abs(z) <= TOWN_Z) return townHeightAt(x, z);
  const fx = clamp((x + HALF_X) / GRID, 0, GX - 1.001), fz = clamp((z + HALF_Z) / GRID, 0, GZ - 1.001);
  const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, k = b * GX + a;
  fill(Math.floor(b / PATCH) * PX + Math.floor(a / PATCH));
  return lerp(lerp(heights[k]!, heights[k + 1]!, u), lerp(heights[k + GX]!, heights[k + GX + 1]!, u), v);
}
