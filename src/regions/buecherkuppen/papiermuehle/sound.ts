import { bed, counted, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { RAD, STAND } from './masse.ts';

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
  sounds: () => [
    { id: 'papiermühle/fall', kind: 'stoffrauschen', at: spot(STAND.fall, 0, 8, 0), near: 8, reach: 55 },
    // eine Umdrehung in 11,8 s, alle 1,1 s fällt eine Gruppe Stampfer
    { id: 'papiermühle/rad', kind: 'papierrad', at: spot(M, RAD.x, RAD.y, RAD.z), near: 9, reach: 54 },
    { id: 'papiermühle/achse', kind: 'radachse', at: spot(M, RAD.x, RAD.y, RAD.z), near: 9, reach: 54, drive: (w) => w.time / 5.9 },
    { id: 'papiermühle/stampfer', kind: 'stampfer', at: spot(M, -3.6, 1.8, -2.6), near: 8, reach: 51, drive: (w) => w.time / 1.1 },
    { id: 'papiermühle/leine', kind: 'flattern', at: spot(M, 7, 3.5, 4), near: 8, reach: 46 },
    { id: 'papiermühle/buchtunnel', kind: 'umblättern', at: spot(STAND.buchtunnel, 0, 3, 0), near: 9, reach: 51, level: hours(7, 21) },
  ],
};
