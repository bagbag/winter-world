import { strike } from '../../../audio/cues.ts';
import { TWEEZERS } from '../../../world/layout.ts';
import type { SoundPlan } from '../../contract.ts';

export const sound: SoundPlan = {
  cues: {
    // Erst brummt es nur, dann schnappt es, dann landet es.
    'ding:großesding': (s, mal) => strike(s, [TWEEZERS[0], 3, TWEEZERS[1]], 12, 90, [['gong', 0, 0.45, 0.5], ...(mal < 2 ? [] : [['schmieden', 0.3, 0.3, 1.5]] as const), ...(mal % 3 ? [] : [['wumms', 0.95, 0.5, 0.9]] as const)]),
  },
};
