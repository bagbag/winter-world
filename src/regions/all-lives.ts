import { life as buecherkuppen } from './buecherkuppen/life.ts';
import { life as harzmeer } from './harzmeer/life.ts';
import { life as gipsgebirge } from './gipsgebirge/life.ts';
import { life as wollweiden } from './wollweiden/life.ts';
import { life as streichholzwald } from './streichholzwald/life.ts';
import { life as glutwinkel } from './glutwinkel/life.ts';
import { life as klemmenau } from './klemmenau/life.ts';
import { life as vorlaeufig } from './vorlaeufig/life.ts';
import type { RegionLife } from './contract.ts';

/** Bewohner der Regionen. Wer hier steht, steht auch in all-plans.ts. Die Stadt lebt noch in src/sim/town.ts. */
export const lives: Partial<Readonly<Record<RegionLife['key'], RegionLife>>> = { vorlaeufig, klemmenau, glutwinkel, streichholzwald, wollweiden, gipsgebirge, harzmeer, buecherkuppen };
