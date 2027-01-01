/** Wo außerhalb der Stadt Bäume und Streichhölzer stehen. Die Ansicht pflanzt danach, und die Simulation weiß daraus, welches Streichholz angetippt wurde. */
import { legDistance } from '../core/path.ts';
import { plans } from '../regions/all-plans.ts';
import { plots } from '../regions/all-plots.ts';
import { aufNaht } from '../regions/naehte/wald.ts';
import { kahl } from '../regions/streichholzwald/wald.ts';
import { TOWN_X, TOWN_Z, heightAt } from './layout.ts';
import { distanceTo, plantTable } from './table/index.ts';
import { wuchs, type TableTree } from './table/forest.ts';
import { built, regionHeight } from './terrain.ts';
import { wayLegs } from './walkway.ts';

/** Fußwege außerhalb der Stadt */
export const legs = wayLegs().filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01 && [a, b].some(([x, z]) => Math.abs(x) > TOWN_X || Math.abs(z) > TOWN_Z));
const pathDist = legDistance(legs);
let wald: readonly TableTree[] | null = null;
/** Alle Bäume außerhalb der Stadt. Grundstücke und Fußwege bleiben frei. */
export const landWald = (): readonly TableTree[] =>
  (wald ??= plantTable(regionHeight, built, (x, z) => plots.some((p) => p.ground.some((b) => distanceTo(b, x, z) < 1)) || (!!plans.streichholzwald && kahl(x, z)) || pathDist(x, z) < 2 || aufNaht(x, z)));

/** `mütze`: trägt von Anfang an eine und brennt nie. `hoch`: Größe in der Höhe, `s` in der Breite */
export type Holz = { readonly x: number; readonly y: number; readonly z: number; readonly s: number; readonly hoch: number; readonly mütze: boolean };
let holz: readonly Holz[] | null = null;
/** Alle Streichhölzer. Ihre Nummer hier ist ihre Kennung. */
export const hölzer = (): readonly Holz[] =>
  (holz ??= landWald().filter((t) => t.kind === 'streichholz' || t.kind === 'muetzenholz').map(({ x, z, s, kind }) => ({ x, y: heightAt(x, z), z, s, hoch: s * wuchs(x, z), mütze: kind === 'muetzenholz' })));
/** So hoch über dem Fuß sitzt der Kopf eines Holzes der Größe 1. */
export const KOPF = 7;
