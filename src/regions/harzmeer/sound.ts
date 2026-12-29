import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as eiskante } from './eiskante/sound.ts';
import { sound as hafen } from './hafen/sound.ts';
import { sound as kante } from './kante/sound.ts';
import { sound as leuchtturm } from './leuchtturm/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'harzmeer/hafen': hafen,
  'harzmeer/kante': kante,
  'harzmeer/leuchtturm': leuchtturm,
  'harzmeer/eiskante': eiskante,
};
