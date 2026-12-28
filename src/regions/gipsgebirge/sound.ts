import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as reissverschlussbahn } from './reissverschlussbahn/sound.ts';
import { sound as salzstollen } from './salzstollen/sound.ts';
import { sound as wetteramt } from './wetteramt/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'gipsgebirge/reissverschlussbahn': reissverschlussbahn,
  'gipsgebirge/salzstollen': salzstollen,
  'gipsgebirge/wetteramt': wetteramt,
};
