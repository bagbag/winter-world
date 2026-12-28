import { strike } from '../../../audio/cues.ts';
import { bed, counted, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { RAD, STAND } from './masse.ts';
import { gang } from './muehle.ts';

const M = STAND.papiermuehle;
/** Papiermühle: Das Wasser ist ein Tuch, darum rauscht es wie Stoff. */
export const sound: SoundPlan = {
  kinds: {
    stoffrauschen: bed('bach', 0.36, 0.6, { type: 'lowpass', frequency: 900 }),
    papierrad: bed('mühle', 0.2, 0.7),
    radachse: counted(['knarren', 0, 0.14, 0.62], ['knarren', 0.5, 0.08, 0.7]),
    stampfer: counted(['wumms', 0, 0.2, 0.8], ['wumms', 0.06, 0.12, 0.86]),
    umblättern: seldom('papier', 0.2, [2.5, 9], [0.6, 0.8]),
  },
  cues: {
    'ding:papierrad': (s, mal) => strike(s, spot(M, RAD.x, RAD.y, RAD.z), 10, 60, [['mühle', 0, 0.5, 1.5], ['papier', 0.15, 0.5, 1.1], ['papier', 0.5, 0.4, 1.4], ['papier', 0.9, 0.3, 0.9], ...(mal % 3 ? [] : [['schelle', 0.3, 0.25, 1.3]] as const)]),
  },
  sounds: () => [
    { id: 'papiermühle/fall', kind: 'stoffrauschen', at: spot(STAND.fall, 0, 8, 0), near: 8, reach: 55 },
    // Die Achse knarrt je halbe Umdrehung, die beiden Stampfergruppen fallen abwechselnd, bei 0,82 ihres Hubs.
    { id: 'papiermühle/rad', kind: 'papierrad', at: spot(M, RAD.x, RAD.y, RAD.z), near: 9, reach: 54 },
    { id: 'papiermühle/achse', kind: 'radachse', at: spot(M, RAD.x, RAD.y, RAD.z), near: 9, reach: 54, drive: (w) => -gang(w.time).a / Math.PI },
    { id: 'papiermühle/stampfer', kind: 'stampfer', at: spot(M, -3.6, 1.8, -2.6), near: 8, reach: 51, drive: (w) => (gang(w.time).w + 0.18) * 2 },
    { id: 'papiermühle/leine', kind: 'flattern', at: spot(M, 7, 3.5, 4), near: 8, reach: 46 },
    { id: 'papiermühle/buchtunnel', kind: 'umblättern', at: spot(STAND.buchtunnel, 0, 3, 0), near: 9, reach: 51 },
  ],
};
