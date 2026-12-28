import { crowdLevel } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { GASTHOF } from './plan.ts';

/** Gasthof „Zum kalten Ofen“: zu hören sind nur die Gäste, geheizt wird nicht. */
export const sound: SoundPlan = {
  sounds: () => [{ id: 'kalter-ofen/gäste', kind: 'stimmen', at: [GASTHOF[0], GASTHOF[1] + 1.2, GASTHOF[2] + 5.7], near: 8, reach: 45, level: crowdLevel(GASTHOF[0], GASTHOF[2] + 5.7, 7, 3), seed: 41 }],
};
