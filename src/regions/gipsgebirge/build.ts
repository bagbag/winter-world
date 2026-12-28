import type { RegionScene } from '../contract.ts';
import { scene as land } from './land/build.ts';
import { scene as raeumhof } from './raeumhof/build.ts';
import { scene as reissverschlussbahn } from './reissverschlussbahn/build.ts';
import { scene as salzstollen } from './salzstollen/build.ts';
import { scene as wetteramt } from './wetteramt/build.ts';

export const scene: RegionScene = {
  ...land,
  districts: { 'gipsgebirge/raeumhof': raeumhof, 'gipsgebirge/salzstollen': salzstollen, 'gipsgebirge/wetteramt': wetteramt, 'gipsgebirge/reissverschlussbahn': reissverschlussbahn },
};
