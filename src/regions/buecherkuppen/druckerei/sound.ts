import { bed, counted, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, net, spot } from '../../hear.ts';
import { ANRUF, STAND } from './masse.ts';
import { druckerei, klingeln } from './zustand.ts';

const Q = net('Bücherkuppen');
/** Druckerei: Vor sechs Uhr hört man die Zeitung, bevor man sie liest. */
export const sound: SoundPlan = {
  kinds: {
    presse: mixed(bed('tiegel', 0.22), seldom('papier', 0.14, [0.7, 1.3], [0.9, 1.1])),
    zeitungstelefon: counted(['gong', 0, 0.2, 1.9], ['gong', 0.12, 0.16, 1.9], ['gong', 0.5, 0.2, 1.9], ['gong', 0.62, 0.16, 1.9]),
  },
  sounds: () => [
    { id: 'druckerei/presse', kind: 'presse', at: spot(STAND, -0.5, 2, 0.5), near: 8, reach: 55, quarter: Q, level: (w) => (druckerei(w).druckt ? 1 : 0) },
    { id: 'druckerei/telefon', kind: 'zeitungstelefon', at: spot(STAND, -7, 1.6, 0.3), near: 6, reach: 45, level: (w) => (w.dayRate < 1.5 && Math.abs(w.hour - ANRUF) < 0.3 ? 1 : 0), drive: (w) => Math.ceil(klingeln(w)) },
    { id: 'druckerei/schreibmaschine', kind: 'schreibmaschine', at: spot(STAND, -6.3, 1.4, 0.6), near: 6, reach: 42, level: manned('buecherkuppen/druckerei:redaktion') },
    { id: 'druckerei/ofen', kind: 'öfchen', at: spot(STAND, -8, 1, -2.1), near: 6, reach: 30, quarter: Q, level: (w) => (w.daylight < 0.45 && druckerei(w).arbeiten ? 1 : 0) },
  ],
};
