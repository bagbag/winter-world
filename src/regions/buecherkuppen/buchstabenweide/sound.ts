import { seldom, mixed } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { schlafen } from './herde.ts';
import { WEIDE } from './masse.ts';

export const sound: SoundPlan = {
  kinds: { klötze: mixed(seldom('knarren', 0.12, [2, 6], [1.5, 2.1])) },
  sounds: () => [{ id: 'buchstabenweide/herde', kind: 'klötze', at: spot(WEIDE, 0, 1, 1), near: 7, reach: 40, level: (w) => (schlafen(w) ? 0 : 1) }],
};
