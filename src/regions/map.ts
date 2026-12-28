import { REGIONS, regionId, type RegionId, type RegionKey, type Slot } from '../world/table/regions.ts';
import type { Sign } from '../contract.ts';

const SIGNS: Readonly<Record<RegionKey, Sign>> = {
  stadt: 'stadt', streichholzwald: 'streichholz', klemmenau: 'blitz', gipsgebirge: 'berg', buecherkuppen: 'buch', glutwinkel: 'flamme', wollweiden: 'windmühle', vorlaeufig: 'zwinge', harzmeer: 'schiff',
};
export type RegionSlot = Slot & { readonly id: RegionId; readonly sign: Sign };
/** Flächen, Reihenfolge und Grenzen stehen in world/table/regions.ts; der Schlüssel ist zugleich der Ordner. */
export const slots: readonly RegionSlot[] = REGIONS.map((r) => ({ ...r, id: regionId(r.key), sign: SIGNS[r.key] }));
/** Regionen ohne Landschaft: Hier liegt die rohe Platte. Ob die Areale einer Region stehen, sagt allein all-plans.ts. */
export const raw: ReadonlySet<RegionId> = new Set();
