import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as muehlen } from './muehlen/sound.ts';
import { sound as schafweide } from './schafweide/sound.ts';
import { sound as spinnerei } from './spinnerei/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'wollweiden/muehlen': muehlen,
  'wollweiden/schafweide': schafweide,
  'wollweiden/spinnerei': spinnerei,
};
