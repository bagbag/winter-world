import { strike } from '../../../audio/cues.ts';
import { smooth } from '../../../core/math.ts';
import { LAGER, hof } from '../../../sim/holztausch.ts';
import { hölzer } from '../../../world/wald.ts';
import type { SoundPlan } from '../../contract.ts';
import { net } from '../../hear.ts';
import { EINWURF } from '../land/lage.ts';
import { GATTER } from './gatter.ts';
import { sägt, werk } from './life.ts';
import { LÖST, MAST, STECKT, TAUCHTOPF, TOPF } from './tauchen.ts';
import { WERK } from './plan.ts';

const AM_TOPF = [MAST[0] + TOPF.x, MAST[1] + 1, MAST[2] + TOPF.z] as const;
const AM_SCHLITZ = [EINWURF.x, 1.7, EINWURF.z1] as const;
/** Schlag dort, wo gerade ein Streichholz ausgetauscht wird */
const amLoch = (s: Parameters<typeof strike>[0], i: number, near: number, reach: number, hits: Parameters<typeof strike>[4], hoch = 0.8): void => {
  const h = hölzer()[i];
  if (h) strike(s, [h.x, h.y + hoch, h.z], near, reach, hits);
};
/** Sägewerk: Das Gatter läuft, solange Erna den Hebel umgelegt hat und Strom da ist. */
export const sound: SoundPlan = {
  cues: {
    [TAUCHTOPF]: (s, mal) => strike(s, AM_TOPF, 10, 60, mal % 3 === 0
      ? [['schneeball', 0.2, 0.6, 0.7], ['knarren', STECKT, 0.3, 1.2], ['knarren', STECKT + 0.6, 0.34, 1.5], ['schneeball', LÖST, 0.9, 0.6], ['becher', LÖST + 0.22, 0.5, 0.5], ['becher', LÖST + 0.5, 0.25, 0.55], ['schelle', LÖST + 0.6, 0.2, 1.6]]
      : [['schneeball', 0.2, 0.7, mal % 3 === 2 ? 0.75 : 0.95], ['zisch', 0.24, 0.12, 1.6], ...(mal % 3 === 2 ? [['schneeball', 0.74, 0.4, 1.6], ['schelle', 0.8, 0.2, 1.5]] as const : [])]),
    [GATTER]: (s, mal) => strike(s, [WERK[0], WERK[1] + 2, WERK[2]], 12, 80, [['handsäge', 0.1, 0.8, 1.3], ['handsäge', 0.9, 0.8, 1.6], ['handsäge', 1.7, 0.7, 1.45], ['holz', 2.5, 0.5, 1.1], ['holz', 2.62, 0.5, 1.25], ['holz', 2.74, 0.5, 1.4], ['holz', 2.86, 0.5, 1.6], ...(mal % 3 ? [] : [['zisch', 3.1, 0.5, 1.2], ['wumms', 3.15, 0.3, 1.6]] as const)]),
    'taucherei/klack': (s) => strike(s, AM_TOPF, 9, 50, [['klopfen', 0, 0.4, 1.3], ['knarren', 0.2, 0.25, 0.9]]),
    'taucherei/plopp': (s) => strike(s, AM_TOPF, 10, 60, [['schneeball', 0, 0.9, 0.55], ['zisch', 0.05, 0.16, 1.3], ['becher', 0.3, 0.2, 0.5]]),
    'taucherei/stups': (s) => strike(s, AM_TOPF, 8, 40, [['schneeball', 0, 0.35, 1.7], ['schelle', 0.1, 0.22, 1.5]]),
    'taucherei/schub': (s) => strike(s, AM_SCHLITZ, 10, 60, [['knarren', 0.4, 0.3, 0.9], ['kufe', 0.7, 0.3, 0.8], ['knarren', 1.9, 0.3, 1.2]]),
    // 1 auf den Schlitten, 2 in die große Schachtel
    'taucherei/rums': (s, wo) => strike(s, wo === 1 ? AM_TOPF : AM_SCHLITZ, 10, 60, [['holz', 0, 0.7, 0.6], ['knarren', 0.1, 0.3, 0.8]]),
    'holztausch/legt': (s, nr) => { const [x, z] = hof(nr)[1]!; strike(s, [x - 4, 1.2, z], 10, 60, [['holz', 0, 0.5, 0.65], ['knarren', 0.12, 0.2, 0.9]]); },
    'holztausch/rutscht': (s) => strike(s, [LAGER[0], 1.2, LAGER[1]], 10, 60, [['kufe', 0.3, 0.3, 1.1], ['holz', 1.5, 0.45, 0.7]]),
    'holztausch/ruckelt': (s, i) => amLoch(s, i, 9, 50, [['knarren', 0, 0.3, 1.2]], 0.5),
    // Der Zollstock: Glied für Glied ein helles Klack
    'holztausch/schaufelt': (s, i) => amLoch(s, i, 8, 45, [['knirsch', 0, 0.35, 1.1], ['schneeball', 0.3, 0.25, 0.7]], 0.3),
    'holztausch/rollt': (s, i) => amLoch(s, i, 9, 50, [['holz', 0, 0.22, 0.6], ['knirsch', 0.05, 0.25, 0.7]], 0.3),
    'holztausch/piept': (s, i) => amLoch(s, i, 9, 50, [['meise', 0, 0.4, 1.2]], 3),
    'holztausch/klack': (s, i) => amLoch(s, i, 10, 60, [['klopfen', 0, 0.34, 1.7], ['holz', 0.02, 0.16, 1.9]], 3),
    'holztausch/sägt': (s, i) => amLoch(s, i, 9, 55, [['handsäge', 0, 0.5, 1]]),
    'holztausch/ab': (s, i) => amLoch(s, i, 10, 60, [['knarren', 0, 0.5, 0.8], ['holz', 0.25, 0.4, 0.9]]),
    'holztausch/plumps': (s, i) => amLoch(s, i, 10, 60, [['schneeball', 0, 0.8, 0.6], ['holz', 0.02, 0.4, 0.7]]),
    'holztausch/plopp': (s, i) => amLoch(s, i, 11, 65, [['knarren', 0, 0.3, 1.5], ['schneeball', 0.12, 0.9, 0.5], ['becher', 0.16, 0.35, 0.55]]),
    'holztausch/klemmt': (s, i) => amLoch(s, i, 10, 60, [['klopfen', 0, 0.45, 1.2], ['holz', 0.05, 0.3, 1.3]]),
    'holztausch/huch': (s, i) => amLoch(s, i, 10, 60, [['schelle', 0, 0.25, 0.8], ['schelle', 0.22, 0.25, 0.6]], 3),
    'holztausch/ruck': (s, i) => amLoch(s, i, 10, 60, [['knarren', 0, 0.45, 1.1]], 3),
    'holztausch/sitzt': (s, i) => amLoch(s, i, 12, 75, [['wumms', 0, 0.4, 1.3], ['holz', 0.02, 0.6, 0.6]]),
    'holztausch/stampft': (s, i) => amLoch(s, i, 8, 45, [['knirsch', 0, 0.4, 0.9], ['schneeball', 0.02, 0.16, 0.8]], 0.1),
    'holztausch/gut': (s, i) => amLoch(s, i, 10, 60, [['schelle', 0, 0.3, 1.2], ['schelle', 0.14, 0.3, 1.6]], 1.5),
  },
  sounds: () => [
    { id: 'sägewerk/gatter', kind: 'sägewerk', at: [WERK[0], WERK[1] + 1.6, WERK[2]], near: 9, reach: 60, gain: 0.75, quarter: net('Streichholzwald'), level: (w) => { return sägt(w) ? 1 : 1 - smooth(4, 9, w.time - werk(w).aus); } },
    { id: 'sägewerk/wald', kind: 'wald', at: [-243, 6, -20], near: 16, reach: 60, seed: 23 },
  ],
};
