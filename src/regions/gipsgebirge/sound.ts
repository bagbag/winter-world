import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as land } from './land/sound.ts';
import { sound as raeumhof } from './raeumhof/sound.ts';
import { sound as reissverschlussbahn } from './reissverschlussbahn/sound.ts';
import { sound as salzstollen } from './salzstollen/sound.ts';
import { sound as wetteramt } from './wetteramt/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'gipsgebirge/raeumhof': raeumhof,
  'gipsgebirge/land': land,
  'gipsgebirge/reissverschlussbahn': reissverschlussbahn,
  'gipsgebirge/salzstollen': salzstollen,
  'gipsgebirge/wetteramt': wetteramt,
};
