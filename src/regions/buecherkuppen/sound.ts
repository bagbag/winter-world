import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as aufklappbuch } from './aufklappbuch/sound.ts';
import { sound as bibliothek } from './bibliothek/sound.ts';
import { sound as buchstabenweide } from './buchstabenweide/sound.ts';
import { sound as druckerei } from './druckerei/sound.ts';
import { sound as papiermuehle } from './papiermuehle/sound.ts';
import { sound as stempelstelle } from './stempelstelle/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'buecherkuppen/aufklappbuch': aufklappbuch,
  'buecherkuppen/bibliothek': bibliothek,
  'buecherkuppen/buchstabenweide': buchstabenweide,
  'buecherkuppen/druckerei': druckerei,
  'buecherkuppen/papiermuehle': papiermuehle,
  'buecherkuppen/stempelstelle': stempelstelle,
};
