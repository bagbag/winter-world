import { an, between, dolly, fahrt, dort, nurMit, type Shot, type V } from '../shots.ts';
import { WACHE } from './feuerwache/plan.ts';
import { GASTHOF } from './kalter-ofen/plan.ts';
import { HALLE } from './kragenknopf/plan.ts';
import { LAGER, WERK } from './saegewerk/plan.ts';

const von = ([x, y, z]: V) => an({ x, y, z }), werk = von(WERK), lade = von(LAGER), wache = von(WACHE), gasthof = von(GASTHOF), halle = von(HALLE);

const PULT = 'streichholzwald/saegewerk:pult', STAPELN = 'streichholzwald/kragenknopf:stapeln';

export const shots: readonly Shot[] = [
  dolly('wald-fern', 17, [-196, 38, 68], [-208, 33, 72], [-244, 4, 4], [-246, 4, 6], () => 1, { auftakt: true, about: 'region:streichholzwald', ap: 0.3 }),
  // Vormittags geht Erna nach der Lade sehen, mittags essen.
  dolly('wald-saegewerk', 18, werk(9, 5, 17), werk(4, 3.8, 14), werk(0, 1.4, 1.5), werk(-0.6, 1.3, 1.6), nurMit(PULT, 2, dort(PULT, WERK[0], WERK[2], 5), (w) => !between(w, 7.4, 10) && !between(w, 10.4, 14)), { about: 'ort:span' }),
  dolly('wald-schublade', 16, lade(9, 9, 30), lade(6, 8, 27), lade(3, 3, 7), lade(3, 3.2, 8), nurMit('streichholzwald/saegewerk:lade', 2.4), { about: 'person:lehrling-splint' }),
  // Unter lauter Streichhölzern hängt eine Feuerglocke. Nachts ist hier nur ein dunkler Turm.
  dolly('wald-feuerwache', 18, wache(22, 10, 22), wache(17, 13, 24), wache(2, 7, 0), wache(2.4, 10.5, 0), (w) => (between(w, 7, 15.6) ? 1.2 : 0), { about: 'ort:feuerwache', zeigt: ['ding:feuerglocke', 2] }),
  dolly('wald-terrasse', 18, gasthof(8, 5, 21), gasthof(3, 3.6, 18), gasthof(-2, 1.4, 5.5), gasthof(-1.5, 1.3, 5.5), nurMit('streichholzwald/kalter-ofen:terrasse', 2, undefined, (w) => between(w, 11, 21)), { about: 'ort:kalter-ofen' }),
  // Vor der Halle fährt der Zug vorbei. Wiche die Kamera ihm aus, geriete sie in die Tanne daneben.
  dolly('wald-kragenknopf', 16, halle(17, 8, 6), halle(14, 6.5, 2), halle(1, 1.4, -2), halle(1, 1.3, -3), nurMit(STAPELN, 1.3, dort(STAPELN, HALLE[0] + 1, HALLE[2] - 3, 8)), { free: true, about: 'person:umlademeister-stapel', hochkant: fahrt(halle(21, 9, 4), halle(18, 7.5, 0), halle(1, 1.4, -4.4), halle(1, 1.3, -4.8)) }),
  dolly('wald-span', 17, [-278, 5, 38], [-281, 4.4, 34], [-286, 8, 7], [-286, 9, 7], () => 1, { about: 'ort:langer-span', zeigt: ['ding:schneekugel'] }),
  dolly('wald-ofen', 11, gasthof(3.4, 4.6, 22.7), gasthof(2, 4.2, 21.5), gasthof(0, 3.5, 0), gasthof(0, 3.5, 0), () => 0.3, { about: 'ort:kalter-ofen' }),
];
