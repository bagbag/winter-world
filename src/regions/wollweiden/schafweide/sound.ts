import { mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { LAGE, MITTE } from './index.ts';

const awake = hours(6.8, 19.8);
/** Schafweide: Die Kleinen rufen hoch, Kloß ruft tief. */
export const sound: SoundPlan = {
  kinds: {
    herde: mixed(seldom('mäh', 0.17, [4, 13], [0.8, 0.95]), seldom('mäh', 0.13, [7, 22], [1.2, 1.4]), seldom('schelle', 0.09, [0.8, 3.5], [0.62, 0.72])),
    fussel: seldom('wuff', 0.14, [25, 70], [1.15, 1.3]),
    tränke: seldom('eisriss', 0.06, [3, 11], [1.5, 2]),
  },
  sounds: () => [
    { id: 'schafweide/herde', kind: 'herde', at: spot({ x: MITTE[0], z: MITTE[1], ry: 0 }, 0, 1, 2), near: 13, reach: 62, level: awake },
    { id: 'schafweide/hund', kind: 'fussel', at: spot(LAGE.hundehütte, 0, 0.5, 0.6), near: 8, reach: 55, level: awake },
    { id: 'schafweide/tränke', kind: 'tränke', at: spot(LAGE.tränke, 0, 0.5, 0), near: 6, reach: 34 },
    { id: 'schafweide/wagen', kind: 'öfchen', at: spot(LAGE.wagen, 0, 1.4, 0), near: 6, reach: 34, level: hours(17, 7) },
  ],
};
