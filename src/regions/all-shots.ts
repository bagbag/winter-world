import type { RegionKey } from '../world/table/regions.ts';
import type { Shot } from './shots.ts';
import { shots as stadt } from './stadt/film.ts';
import { shots as buecherkuppen } from './buecherkuppen/film.ts';
import { shots as vorlaeufig } from './vorlaeufig/film.ts';
import { shots as klemmenau } from './klemmenau/film.ts';
import { shots as glutwinkel } from './glutwinkel/film.ts';
import { shots as streichholzwald } from './streichholzwald/film.ts';
import { shots as wollweiden } from './wollweiden/film.ts';
import { shots as gipsgebirge } from './gipsgebirge/film.ts';
import { shots as harzmeer } from './harzmeer/film.ts';

/** Filmeinstellungen je Gegend. Jede braucht mindestens einen Auftakt (`Shot.auftakt`). */
export const shots: Partial<Readonly<Record<RegionKey, readonly Shot[]>>> = { stadt, vorlaeufig, klemmenau, glutwinkel, streichholzwald, wollweiden, gipsgebirge, buecherkuppen, harzmeer };
