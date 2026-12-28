import { strike } from '../../../audio/cues.ts';
import { seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, spot } from '../../hear.ts';
import { FELD, LAGE } from './masse.ts';

/** Drinnen klopft der kleine Stempel, draußen der große. */
export const sound: SoundPlan = {
  kinds: { stempeln: seldom('klopfen', 0.14, [5, 15], [0.8, 0.95]) },
  cues: { 'ding:stempel': (s) => void strike(s, spot(LAGE, FELD[0], 0.5, FELD[1]), 7, 60, [['holz', 0.3, 0.7, 0.55], ['relais', 0.3, 0.3, 0.6], ['zahn', 0.9, 0.1, 1.2]]) },
  sounds: () => [{ id: 'stempelstelle/tisch', kind: 'stempeln', at: spot(LAGE, 0.4, 0.9, 0.3), near: 5, reach: 32, level: manned('buecherkuppen/stempelstelle:tisch') }],
};
