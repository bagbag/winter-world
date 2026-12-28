import type { SoundPlan } from '../../contract.ts';
import { net } from '../../hear.ts';
import { werk } from './life.ts';
import { WERK } from './plan.ts';

/** Sägewerk: Das Gatter läuft, solange Erna den Hebel umgelegt hat und Strom da ist. */
export const sound: SoundPlan = {
  sounds: () => [
    { id: 'sägewerk/gatter', kind: 'sägewerk', at: [WERK[0], WERK[1] + 1.6, WERK[2]], near: 9, reach: 60, gain: 0.75, quarter: net('Streichholzwald'), level: (w) => (werk(w).läuft ? 1 : 0) },
    { id: 'sägewerk/wald', kind: 'wald', at: [-243, 6, -20], near: 16, reach: 60, seed: 23 },
  ],
};
