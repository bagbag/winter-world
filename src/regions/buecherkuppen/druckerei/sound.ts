import { bed, counted, mixed, seldom } from '../../../audio/kinds.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { ANRUF, LAEUTEN, STAND } from './masse.ts';
import { druckerei } from './zustand.ts';

const Q = net('Bücherkuppen');
/** Sekunden seit dem Anruf um 3:40, wie `klingeln` in build.ts: drei Mal alle zwei Sekunden */
const call = (w: { hour: number }): number => ((w.hour - ANRUF) * DAY_SECONDS) / 24 / 2;
/** Zu hören ist, wer wirklich da ist: Agathe an der Schreibmaschine, die Presse mit umgelegtem Hebel. */
const run = (w: World): number => (druckerei(w).druckt ? 1 : 0), typing = (w: World): number => (w.people.visits.rooms.has('buecherkuppen/druckerei:redaktion') && w.people.visits.at('buecherkuppen/druckerei:redaktion').some((p) => p.pose === 'sitz') ? 1 : 0);
/** Druckerei: Vor sechs Uhr hört man die Zeitung, bevor man sie liest. */
export const sound: SoundPlan = {
  kinds: {
    presse: mixed(bed('tiegel', 0.22), seldom('papier', 0.14, [0.7, 1.3], [0.9, 1.1])),
    zeitungstelefon: counted(['gong', 0, 0.2, 1.9], ['gong', 0.12, 0.16, 1.9], ['gong', 0.5, 0.2, 1.9], ['gong', 0.62, 0.16, 1.9]),
  },
  sounds: () => [
    { id: 'druckerei/presse', kind: 'presse', at: spot(STAND, -0.5, 2, 0.5), near: 8, reach: 55, quarter: Q, level: run },
    { id: 'druckerei/telefon', kind: 'zeitungstelefon', at: spot(STAND, -7, 1.6, 0.3), near: 6, reach: 45, level: (w) => (w.dayRate < 1.5 && call(w) > -1 && call(w) < LAEUTEN ? 1 : 0), drive: (w) => Math.max(0, call(w) + 1) },
    { id: 'druckerei/schreibmaschine', kind: 'schreibmaschine', at: spot(STAND, -6.3, 1.4, 0.6), near: 6, reach: 42, level: typing },
    { id: 'druckerei/ofen', kind: 'öfchen', at: spot(STAND, -8, 1, -2.1), near: 6, reach: 30, quarter: Q, level: (w) => (w.daylight < 0.45 && druckerei(w).arbeiten ? 1 : 0) },
  ],
};
