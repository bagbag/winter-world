/**
 * Der ganze Tisch als Landschaft: Höhe und Bodenart, dazu Vorschläge für Wege, Wald, Wahrzeichen und Nachtlicht.
 * Reine Rechnung ohne three, ohne Browser und ohne den Lageplan der Stadt.
 */
import { clamp } from '../../core/math.ts';
import { TABLE, builtFrom, regionAt, type Raw } from './regions.ts';
import { joinRegions, type Height } from './height.ts';
import { groundAt, type Bodenart } from './ground.ts';

export type Board = {
  /** Naturgelände ohne Trassen und Bauflächen. In den Grenzen der Stadt genau `town(x, z)`. Außerhalb des Tisches gilt der Rand. */
  height(x: number, z: number): number;
  ground(x: number, z: number): Bodenart;
};
export function makeBoard(town: Height, raw: Raw): Board {
  const built = builtFrom(raw), of = joinRegions(town, built);
  const height: Height = (x, z) => {
    const u = clamp(x, TABLE.x0, TABLE.x1), v = clamp(z, TABLE.z0, TABLE.z1);
    return of(regionAt(u, v), u, v);
  };
  return { height, ground: (x, z) => groundAt(x, z, height(x, z), built) };
}
export { groundAt, type Bodenart, type Belag, type Tritt } from './ground.ts';
export { joinRegions, rawLevel, type Height, type RegionHeight } from './height.ts';
export { layWays, type Ways } from './ways.ts';
export { forestAt, plantTable, type TableTree, type TreeKind } from './forest.ts';
export * from './naehte.ts';
export * from './network.ts';
export * from './places.ts';
export * from './regions.ts';
