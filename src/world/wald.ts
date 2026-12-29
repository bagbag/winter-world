/** Wo außerhalb der Stadt Bäume und Streichhölzer stehen. Die Ansicht pflanzt danach, und die Simulation weiß daraus, welches Streichholz angetippt wurde. */
import { clamp } from '../core/math.ts';
import { plans } from '../regions/all-plans.ts';
import { plots } from '../regions/all-plots.ts';
import { aufNaht } from '../regions/naehte/wald.ts';
import { kahl } from '../regions/streichholzwald/wald.ts';
import { TOWN_X, TOWN_Z, heightAt, walk } from './layout.ts';
import { distanceTo, plantTable } from './table/index.ts';
import { wuchs, type TableTree } from './table/forest.ts';
import { built, regionHeight } from './terrain.ts';

/** Fußwege außerhalb der Stadt */
export const legs = walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).map((b, i) => [l.pts[i]!, b] as const))).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01 && [a, b].some(([x, z]) => Math.abs(x) > TOWN_X || Math.abs(z) > TOWN_Z));
const onPath = (x: number, z: number): boolean => legs.some(([[ax, az], [bx, bz]]) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - ax - dx * t, z - az - dz * t) < 2;
});
let wald: readonly TableTree[] | null = null;
/** Alle Bäume außerhalb der Stadt. Grundstücke und Fußwege bleiben frei. */
export const landWald = (): readonly TableTree[] =>
  (wald ??= plantTable(regionHeight, built, (x, z) => plots.some((p) => p.ground.some((b) => distanceTo(b, x, z) < 1)) || (!!plans.streichholzwald && kahl(x, z)) || onPath(x, z) || aufNaht(x, z)));

/** `mütze`: trägt von Anfang an eine und brennt nie. `hoch`: Größe in der Höhe, `s` in der Breite */
export type Holz = { readonly x: number; readonly y: number; readonly z: number; readonly s: number; readonly hoch: number; readonly mütze: boolean };
let holz: readonly Holz[] | null = null;
/** Alle Streichhölzer. Ihre Nummer hier ist ihre Kennung. */
export const hölzer = (): readonly Holz[] =>
  (holz ??= landWald().filter((t) => t.kind === 'streichholz' || t.kind === 'muetzenholz').map(({ x, z, s, kind }) => ({ x, y: heightAt(x, z), z, s, hoch: s * wuchs(x, z), mütze: kind === 'muetzenholz' })));
/** So hoch über dem Fuß sitzt der Kopf eines Holzes der Größe 1. */
export const KOPF = 7;
