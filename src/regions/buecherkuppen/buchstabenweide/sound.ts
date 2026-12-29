import { strike } from '../../../audio/cues.ts';
import { seldom, mixed } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { griff } from '../../../sim/griffe.ts';
import { spot } from '../../hear.ts';
import { drinnen, schlafen } from './herde.ts';
import { BUCHSTABEN } from './locken.ts';
import { WEIDE } from './masse.ts';

export const sound: SoundPlan = {
  kinds: { klötze: mixed(seldom('knarren', 0.12, [2, 6], [1.5, 2.1])) },
  cues: {
    [BUCHSTABEN]: (s, mal) => {
      const wo = griff(s.w, BUCHSTABEN).tipps.at(-1)?.wo, leise = drinnen(s.w) ? 0.5 : 1;
      strike(s, wo ? [wo.x, wo.y, wo.z] : spot(WEIDE, 0, 1, 4), 9, 60, [
        ['holz', 0, 0.3 * leise, 1.3], ['holz', 0.6, 0.45 * leise, 0.95],
        // Das Wort: Sie landen der Reihe nach, dann klingt es noch einmal durch, und alle fliegen auseinander.
        ...(mal % 3 || leise < 1 ? [] : ([0, 1, 2, 3].flatMap((k) => [['holz', 0.95 + k * 0.28, 0.4, 1 + k * 0.12], ['schelle', 1.8 + k * 0.4, 0.2, [1, 1.26, 1.5, 2][k]!], ['holz', 6.4 + k * 0.12, 0.3, 1.2 - k * 0.1]] as ['holz' | 'schelle', number, number, number][]))),
      ]);
    },
  },
  sounds: () => [{ id: 'buchstabenweide/herde', kind: 'klötze', at: spot(WEIDE, 0, 1, 1), near: 7, reach: 40, level: (w) => (schlafen(w) ? 0 : 1) }],
};
