import { counted, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { zimmer } from './blende.ts';
import { ORT } from './masse.ts';

const bastelt = hours(10, 22.4), heizt = hours(9, 23);
/** Modellbauklub: die Stadt noch einmal, klein und eine Oktave höher */
export const sound: SoundPlan = {
  kinds: {
    modellbahn: counted(['schiene', 0, 0.16, 1.9], ['schiene', 0.09, 0.12, 2]),
    bastler: mixed(seldom('holz', 0.12, [2, 8], [1.2, 1.5]), seldom('papier', 0.1, [5, 14], [1.1, 1.3])),
  },
  sounds: () => {
    let way = 0, at = 0;
    return [
      {
        id: 'klub/modellbahn', kind: 'modellbahn', at: spot(ORT, 0, 3.6, 0.25), near: 6, reach: 30, level: () => zimmer.laut,
        // Sie fährt, wie der große Zug fährt.
        drive: (w) => {
          way += Math.max(0, w.time - at) * (w.rail.trains[0]?.v ?? 0);
          at = w.time;
          return way / 9.5;
        },
      },
      { id: 'klub/wanduhr', kind: 'uhr', at: spot(ORT, -2.3, 4.2, -2.4), near: 5, reach: 23, level: () => zimmer.laut, drive: (w) => w.time },
      { id: 'klub/bastler', kind: 'bastler', at: spot(ORT, 0.4, 3.5, -2.2), near: 6, reach: 30, level: (w) => bastelt(w) * zimmer.laut },
      { id: 'klub/kocher', kind: 'öfchen', at: spot(ORT, -2.4, 3.5, -2.2), near: 4, reach: 21, gain: 0.6, level: (w) => heizt(w) * zimmer.laut },
    ];
  },
};
