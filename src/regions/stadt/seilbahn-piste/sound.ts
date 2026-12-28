import { bed, counted } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { GAESTE, HUETTE } from './index.ts';
import { raupeAt } from './raupe.ts';
import { MITTE, TAL, fluegel } from './seil.ts';

/** Seilbahn und Piste. Antrieb im Tal und Schlepplift kommen aus src/audio. */
export const sound: SoundPlan = {
  kinds: { zahnräder: bed('mahlwerk', 0.2, 1.3), pistenraupe: bed('traktor', 0.4, 0.75, { type: 'lowpass', frequency: 900 }), streckenglocke: counted(['gong', 0, 0.26, 0.86]) },
  sounds: () => {
    let up = false, rings = 0;
    return [
      { id: 'seilbahn/zahnräder', kind: 'zahnräder', at: [TAL.x - 1, 4, TAL.z - 1.9], near: 6, reach: 34, quarter: net('Bergdorf') },
      { id: 'piste/hütte', kind: 'öfchen', at: spot(HUETTE, GAESTE[0]!.x, 1.2, GAESTE[0]!.z), near: 6, reach: 30, level: hours(10.5, 22) },
      { id: 'piste/gäste', kind: 'stimmen', at: spot(HUETTE, GAESTE[0]!.x, 1.4, GAESTE[0]!.z), near: 8, reach: 42, level: hours(10.5, 17.5), seed: 21 },
      { id: 'piste/raupe', kind: 'pistenraupe', near: 7, reach: 50, at: (w, out) => { const q = raupeAt(w); out.x = q.x, out.y = q.y + 0.6, out.z = q.z; }, level: (w) => (raupeAt(w).faehrt ? 1 : 0) },
      {
        id: 'seilbahn/streckenglocke', kind: 'streckenglocke', at: [MITTE.x + 0.5, MITTE.y + 1.3, MITTE.z + 0.8], near: 8, reach: 60,
        // Ein Schlag, wenn sich das Flügelsignal hebt
        drive: (w) => {
          const now = fluegel(w) > 0.5;
          if (now && !up) rings++;
          up = now;
          return rings;
        },
      },
    ];
  },
};
