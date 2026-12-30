import { strike } from '../../../audio/cues.ts';
import type { SoundPlan } from '../../contract.ts';
import { BERG } from './masse.ts';
import { PINGUINE, losgesprungen, schläft } from './schlange.ts';

const [x, y, z] = BERG.at;
export const sound: SoundPlan = {
  cues: {
    // Für jeden, der springt, ein Absprung und ein Platsch. Springt keiner, klatschen alle.
    [PINGUINE]: (s) => strike(s, [x, y + 1, z + 4], 14, 90, schläft(s.w)
      ? [['holz', 0.2, 0.1, 1.5], ['holz', 0.5, 0.1, 1.6], ['holz', 0.8, 0.1, 1.7]]
      : losgesprungen(s.w)
        ? Array.from({ length: losgesprungen(s.w) }, (_, i) => 1.3 + i * 0.22).flatMap((t, i) => [['holz', t - 1.2, 0.16, 1.5 + (i % 3) * 0.12], ['schneeball', t, 0.5, 0.55 + i * 0.05], ['zisch', t + 0.04, 0.12, 0.8]] as const)
        : Array.from({ length: 7 }, (_, i) => ['holz', 0.35 + i * 0.16, 0.16, 1.5 + (i % 3) * 0.12] as const)),
  },
};
