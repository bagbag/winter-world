import { strike } from '../../../audio/cues.ts';
import { seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, spot } from '../../hear.ts';
import { LAGE } from './masse.ts';

/** Leder knarrt, und an der Theke wird geklingelt. */
export const sound: SoundPlan = {
  kinds: { koffer: seldom('knarren', 0.09, [14, 34], [0.8, 1]), theke: seldom('türglocke', 0.09, [22, 48], [1.25, 1.4]) },
  cues: { 'ding:garderobenglocke': (s) => void strike(s, spot(LAGE, 0.5, 1.2, 2), 7, 55, [['türglocke', 0, 0.4, 1.35], ['rollen', 0.3, 0.22, 1.5], ['zahn', 0.6, 0.12, 1.6], ['zahn', 1.3, 0.12, 1.6], ['zahn', 2, 0.1, 1.5]]) },
  sounds: () => [
    { id: 'mantelkoffer/leder', kind: 'koffer', at: spot(LAGE, 0, 4, 0), near: 6, reach: 34 },
    { id: 'mantelkoffer/theke', kind: 'theke', at: spot(LAGE, 0.5, 1.2, 2), near: 5, reach: 34, level: manned('glutwinkel/mantelkoffer:theke') },
  ],
};
