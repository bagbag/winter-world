import { REGIONS, regionId, type RegionId, type RegionKey, type Slot } from '../world/table/regions.ts';
import type { Sign } from '../contract.ts';
import { plans } from './all-plans.ts';

const SIGNS: Readonly<Record<RegionKey, Sign>> = {
  stadt: 'stadt', streichholzwald: 'streichholz', klemmenau: 'blitz', gipsgebirge: 'berg', buecherkuppen: 'buch', glutwinkel: 'flamme', wollweiden: 'windmühle', vorlaeufig: 'zwinge', harzmeer: 'schiff',
};
/** Eine Region ist gebaut, sobald ihr Plan in all-plans.ts steht. Vorher liegt dort die rohe Platte. */
export type RegionSlot = Slot & { readonly id: RegionId; readonly sign: Sign; readonly state: 'gebaut' | 'roh' };
/** Flächen, Reihenfolge und Grenzen stehen in world/table/regions.ts; der Schlüssel ist zugleich der Ordner. */
export const slots: readonly RegionSlot[] = REGIONS.map((r) => ({ ...r, id: regionId(r.key), sign: SIGNS[r.key], state: plans[r.key] ? 'gebaut' : 'roh' }));
/** Für `makeBoard` */
export const raw: ReadonlySet<RegionId> = new Set(slots.filter((s) => s.state === 'roh').map((s) => s.id));
