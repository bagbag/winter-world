import type { RegionKey } from '../world/table/regions.ts';
import type { RegionPlan } from './contract.ts';
import { plan as stadt } from './stadt/plan.ts';

/** Gebaute Regionen. Erst wer hier steht, erscheint auf dem Tisch, alle anderen bleiben rohe Platte. */
export const plans: Partial<Readonly<Record<RegionKey, RegionPlan>>> = { stadt };
