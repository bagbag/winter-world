import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as glasblaeserei } from './glasblaeserei/sound.ts';
import { sound as grosserOfen } from './grosser-ofen/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'glutwinkel/glasblaeserei': glasblaeserei,
  'glutwinkel/grosser-ofen': grosserOfen,
};
