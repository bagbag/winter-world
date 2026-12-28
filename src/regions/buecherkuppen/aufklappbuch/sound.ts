import { strike } from '../../../audio/cues.ts';
import { mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { BILDER, BUCH, VORLESER, seite } from './masse.ts';
import { buch } from './zustand.ts';

const hier = (i: number) => spot(BUCH, BILDER[i]!.u, seite(BILDER[i]!.u) + 3, -4);
export const sound: SoundPlan = {
  kinds: { papierrascheln: mixed(seldom('papier', 0.2, [1.5, 5], [0.7, 1])) },
  cues: {
    'ding:papierschiff': (s, mal) => strike(s, hier(0), 10, 60, [['papier', 0, 0.5, 0.8], ['papier', 0.45, 0.4, 1], mal % 3 ? ['bach', 0.5, 0.25, 1.4] : ['bach', 0.7, 0.6, 0.8]]),
    'ding:papierburg': (s, mal) => strike(s, hier(1), 10, 60, [['papier', 0, 0.5, 0.75], ['knarren', 0.5, 0.35, 1.2], ['wumms', 1.1, 0.3, 1.5], ...(mal % 3 ? [] : [['schelle', 1.2, 0.3, 1.2]] as const)]),
    'ding:papierdrache': (s, mal) => strike(s, hier(2), 10, 60, [['papier', 0, 0.5, 0.7], mal % 3 ? ['zisch', 0.5, 0.3, 0.7] : ['schneeball', 1.1, 0.7, 0.6], ['papier', 1.15, 0.4, 1.2]]),
  },
  sounds: () => [{ id: 'aufklappbuch/seiten', kind: 'papierrascheln', at: spot(BUCH, VORLESER.u, seite(VORLESER.u), -4), near: 8, reach: 45, level: (w) => (buch(w).bilder.some((b) => b.auf) ? 1 : 0) }],
};
