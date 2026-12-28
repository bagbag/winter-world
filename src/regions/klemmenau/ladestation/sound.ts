import { strike } from '../../../audio/cues.ts';
import { seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, net, spot } from '../../hear.ts';
import { LAGE } from './masse.ts';

/** Die Batterie summt, am Tresen klappern Becher. */
export const sound: SoundPlan = {
  kinds: { becher: seldom('becher', 0.1, [12, 30], [0.95, 1.1]), summen: seldom('trafo', 0.06, [9, 22], [1.2, 1.35]) },
  cues: { 'ding:ladehebel': (s) => void strike(s, spot(LAGE, 2.5, 1.3, 2), 7, 55, [['relais', 0, 0.4, 0.9], ['zahn', 0.35, 0.12, 1.2], ['zahn', 0.65, 0.12, 1.35], ['zahn', 0.95, 0.12, 1.5], ['schelle', 1.6, 0.2, 1.4]]) },
  sounds: () => [
    { id: 'ladestation/tresen', kind: 'becher', at: spot(LAGE, 0.8, 1.1, 0.7), near: 5, reach: 32, level: manned('klemmenau/ladestation:tresen') },
    { id: 'ladestation/summen', kind: 'summen', at: spot(LAGE, 0, 4, 0), near: 6, reach: 30, quarter: net('Klemmenau') },
  ],
};
