import { strike } from '../../../audio/cues.ts';
import type { SoundPlan } from '../../contract.ts';
import { net } from '../../hear.ts';
import { werk } from './life.ts';
import { LÖST, MAST, STECKT, TAUCHTOPF, TOPF } from './tauchen.ts';
import { WERK } from './plan.ts';

const AM_TOPF = [MAST[0] + TOPF.x, MAST[1] + 1, MAST[2] + TOPF.z] as const;
/** Sägewerk: Das Gatter läuft, solange Erna den Hebel umgelegt hat und Strom da ist. */
export const sound: SoundPlan = {
  cues: {
    [TAUCHTOPF]: (s, mal) => strike(s, AM_TOPF, 10, 60, mal % 3 === 0
      ? [['schneeball', 0.2, 0.6, 0.7], ['knarren', STECKT, 0.3, 1.2], ['knarren', STECKT + 0.6, 0.34, 1.5], ['schneeball', LÖST, 0.9, 0.6], ['becher', LÖST + 0.22, 0.5, 0.5], ['becher', LÖST + 0.5, 0.25, 0.55], ['schelle', LÖST + 0.6, 0.2, 1.6]]
      : [['schneeball', 0.2, 0.7, mal % 3 === 2 ? 0.75 : 0.95], ['zisch', 0.24, 0.12, 1.6], ...(mal % 3 === 2 ? [['schneeball', 0.74, 0.4, 1.6], ['schelle', 0.8, 0.2, 1.5]] as const : [])]),
    'taucherei/klack': (s) => strike(s, AM_TOPF, 9, 50, [['klopfen', 0, 0.4, 1.3], ['knarren', 0.2, 0.25, 0.9]]),
    'taucherei/plopp': (s) => strike(s, AM_TOPF, 10, 60, [['schneeball', 0, 0.9, 0.55], ['zisch', 0.05, 0.16, 1.3], ['becher', 0.3, 0.2, 0.5]]),
    'taucherei/stups': (s) => strike(s, AM_TOPF, 8, 40, [['schneeball', 0, 0.35, 1.7], ['schelle', 0.1, 0.22, 1.5]]),
    // 1 auf den Schlitten, 2 auf den Stoß
    'taucherei/rums': (s, wo) => strike(s, wo === 1 ? AM_TOPF : [-246, 1.6, 12.6], 10, 60, [['holz', 0, 0.7, 0.6], ['knarren', 0.1, 0.3, 0.8]]),
  },
  sounds: () => [
    { id: 'sägewerk/gatter', kind: 'sägewerk', at: [WERK[0], WERK[1] + 1.6, WERK[2]], near: 9, reach: 60, gain: 0.75, quarter: net('Streichholzwald'), level: (w) => (werk(w).läuft ? 1 : 0) },
    { id: 'sägewerk/wald', kind: 'wald', at: [-243, 6, -20], near: 16, reach: 60, seed: 23 },
  ],
};
