import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as bauplaetze } from './bauplaetze/sound.ts';
import { sound as rathaus } from './rathaus/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'vorlaeufig/bauplaetze': bauplaetze,
  'vorlaeufig/rathaus': rathaus,
};
