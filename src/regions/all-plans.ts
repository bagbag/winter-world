import type { RegionKey } from '../world/table/regions.ts';
import type { RegionPlan } from './contract.ts';
import { plan as vorlaeufig } from './vorlaeufig/plan.ts';
import { plan as klemmenau } from './klemmenau/plan.ts';
import { plan as glutwinkel } from './glutwinkel/plan.ts';
import { plan as streichholzwald } from './streichholzwald/plan.ts';
import { plan as wollweiden } from './wollweiden/plan.ts';
import { plan as gipsgebirge } from './gipsgebirge/plan.ts';
import { plan as harzmeer } from './harzmeer/plan.ts';
import { plan as buecherkuppen } from './buecherkuppen/plan.ts';
import { plan as stadt } from './stadt/plan.ts';

/** Regionen, deren Areale stehen. Von allen anderen zeigt der Tisch nur die Landschaft (`raw` in map.ts). */
export const plans: Partial<Readonly<Record<RegionKey, RegionPlan>>> = { stadt, vorlaeufig, klemmenau, glutwinkel, streichholzwald, wollweiden, gipsgebirge, harzmeer, buecherkuppen };
