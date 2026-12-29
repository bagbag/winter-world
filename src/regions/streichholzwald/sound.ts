import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as baumschule } from './baumschule/sound.ts';
import { sound as feuerwache } from './feuerwache/sound.ts';
import { sound as kalterOfen } from './kalter-ofen/sound.ts';
import { sound as land } from './land/sound.ts';
import { sound as saegewerk } from './saegewerk/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'streichholzwald/baumschule': baumschule, 'streichholzwald/feuerwache': feuerwache,
  'streichholzwald/kalter-ofen': kalterOfen,
  'streichholzwald/saegewerk': saegewerk, 'streichholzwald/land': land,
};
