import type { RegionKey } from '../world/table/regions.ts';
import type { RegionPlan } from './contract.ts';
import { plan as stadt } from './stadt/plan.ts';

/** Regionen, deren Areale stehen. Von allen anderen zeigt der Tisch nur die Landschaft (`raw` in map.ts). */
export const plans: Partial<Readonly<Record<RegionKey, RegionPlan>>> = { stadt };
