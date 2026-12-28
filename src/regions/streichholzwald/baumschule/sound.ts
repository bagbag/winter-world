import { strike } from '../../../audio/cues.ts';
import { seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, spot } from '../../hear.ts';
import { LAGE } from './masse.ts';

/** Die Klasse knarrt leise, an der Tafel wird geklopft. */
export const sound: SoundPlan = {
  kinds: { klasse: seldom('baum', 0.12, [9, 22], [1.25, 1.5]), tafel: seldom('klopfen', 0.08, [14, 36], [1.3, 1.5]) },
  cues: { 'ding:schulglocke': (s) => void strike(s, spot(LAGE, 3.6, 2.6, 0.9), 8, 65, [['schelle', 0, 0.42, 1], ['schelle', 0.42, 0.34, 1.02], ['schelle', 0.84, 0.26, 1], ['holz', 0.5, 0.25, 1.4]]) },
  sounds: () => [
    { id: 'baumschule/klasse', kind: 'klasse', at: spot(LAGE, 0, 1, 1), near: 5, reach: 32 },
    { id: 'baumschule/tafel', kind: 'tafel', at: spot(LAGE, 0, 2, -4), near: 5, reach: 32, level: manned('streichholzwald/baumschule:unterricht') },
  ],
};
