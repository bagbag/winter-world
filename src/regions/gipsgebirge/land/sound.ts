import { strike } from '../../../audio/cues.ts';
import type { SoundPlan } from '../../contract.ts';
import { LAMPE, SCHALTER } from './lage.ts';

export const sound: SoundPlan = {
  cues: {
    // Unten klackt der Schalter, oben summt kurz darauf der Berg. Beim dritten Mal knistert der Wackelkontakt.
    'ding:bergschalter': (s, mal) => {
      strike(s, [SCHALTER.x, SCHALTER.y + 1, SCHALTER.z], 16, 120, [['schütz', 0, 0.5, 0.8], ['holz', 0.03, 0.35, 0.6], ...(mal % 3 ? [] : [['relais', 0.5, 0.3], ['relais', 0.95, 0.3, 1.1], ['relais', 1.4, 0.3, 0.9]] as const)]);
      strike(s, [LAMPE.x, LAMPE.y + 6, LAMPE.z], 18, 120, [['schütz', 0.05, 0.3, 0.6]]);
    },
  },
};
