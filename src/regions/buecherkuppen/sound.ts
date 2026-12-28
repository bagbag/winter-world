import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as bibliothek } from './bibliothek/sound.ts';
import { sound as druckerei } from './druckerei/sound.ts';
import { sound as papiermuehle } from './papiermuehle/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'buecherkuppen/bibliothek': bibliothek,
  'buecherkuppen/druckerei': druckerei,
  'buecherkuppen/papiermuehle': papiermuehle,
};
