import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as glasblaeserei } from './glasblaeserei/sound.ts';
import { sound as grosserOfen } from './grosser-ofen/sound.ts';
import { sound as land } from './land/sound.ts';
import { sound as mantelkoffer } from './mantelkoffer/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'glutwinkel/glasblaeserei': glasblaeserei,
  'glutwinkel/grosser-ofen': grosserOfen, 'glutwinkel/mantelkoffer': mantelkoffer,
  'glutwinkel/land': land,
};
