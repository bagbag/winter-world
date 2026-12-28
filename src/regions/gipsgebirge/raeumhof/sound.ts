import { bed, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { strike } from '../../../audio/cues.ts';
import { manned, spot } from '../../hear.ts';
import { LAGE } from './masse.ts';

/** Die Kanne zischt, die Suppe blubbert, und wer isst, klappert. */
export const sound: SoundPlan = {
  kinds: {
    ausgießer: seldom('zisch', 0.14, [7, 18], [0.55, 0.75]),
    suppentopf: mixed(bed('kessel', 0.1, 0.8, { type: 'lowpass', frequency: 700 }), seldom('becher', 0.1, [6, 16], [0.8, 1.1])),
  },
  cues: {
    'ding:thermosdeckel': (s) => void strike(s, spot(LAGE, 0, 11, 0), 10, 70, [['relais', 0, 0.2, 0.7], ['lokzisch', 0.05, 0.3, 1.1], ['zisch', 0.1, 0.45, 0.8], ['schneeball', 2.1, 0.4, 0.6], ['schneeball', 2.4, 0.32, 0.55]]),
  },
  sounds: () => [
    { id: 'raeumhof/ausgießer', kind: 'ausgießer', at: spot(LAGE, 1.75, 11.2, 1.9), near: 8, reach: 55 },
    { id: 'raeumhof/suppe', kind: 'suppentopf', at: spot(LAGE, -0.45, 1.3, -0.95), near: 4, reach: 24, level: manned('gipsgebirge/raeumhof:theke') },
  ],
};
