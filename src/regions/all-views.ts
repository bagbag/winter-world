import type { RegionScene } from './contract.ts';
import { scene as vorlaeufig } from './vorlaeufig/build.ts';
import { scene as klemmenau } from './klemmenau/build.ts';
import { scene as glutwinkel } from './glutwinkel/build.ts';
import { scene as streichholzwald } from './streichholzwald/build.ts';
import { scene as wollweiden } from './wollweiden/build.ts';
import { scene as gipsgebirge } from './gipsgebirge/build.ts';
import { scene as harzmeer } from './harzmeer/build.ts';
import { scene as buecherkuppen } from './buecherkuppen/build.ts';
import { scene as stadt } from './stadt/build.ts';

/** Gebaute Regionen, Schlüssel ist der Ordner */
export const scenes: Readonly<Record<string, RegionScene>> = { stadt, vorlaeufig, klemmenau, glutwinkel, streichholzwald, wollweiden, gipsgebirge, harzmeer, buecherkuppen };
