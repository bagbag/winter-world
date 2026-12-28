import { strike } from '../../../audio/cues.ts';
import type { SoundPlan } from '../../contract.ts';
import { GLOCKE } from './lage.ts';

export const sound: SoundPlan = {
  cues: {
    // Klopfen ans Glas, dann gähnt er. Beim dritten Mal zwitschert es.
    'ding:frühling': (s, mal) => {
      const at = [GLOCKE.x, 5, GLOCKE.z] as const;
      strike(s, at, 12, 80, [['klopfen', 0, 0.35, 1.3], ...(mal % 3 ? [] : [['meise', 0.6, 0.4], ['meise', 1.6, 0.35, 1.1]] as const)]);
      s.kit.fetch('gähnen', { what: 'laut', art: 'gähnen' }, s.now + 1.5, (b) => {
        const v = b && s.open({ at, near: 12, reach: 60, gain: 1 }, 'welt', true);
        if (!v) return;
        v.once = true;
        v.strip.play(b, s.now + 0.15, 0.4, 0.85);
      });
    },
  },
};
