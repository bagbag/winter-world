import { an, between, dolly, nurMit, type Shot, type V } from '../shots.ts';
import { WACHE } from './feuerwache/plan.ts';
import { GASTHOF } from './kalter-ofen/plan.ts';
import { HALLE } from './kragenknopf/plan.ts';
import { LAGER, WERK } from './saegewerk/plan.ts';

const von = ([x, y, z]: V) => an({ x, y, z }), werk = von(WERK), lade = von(LAGER), wache = von(WACHE), gasthof = von(GASTHOF), halle = von(HALLE);

export const shots: readonly Shot[] = [
  dolly('wald-fern', 17, [-196, 38, 68], [-208, 33, 72], [-244, 4, 4], [-246, 4, 6], () => 1, { auftakt: true, about: 'region:streichholzwald', ap: 0.3 }),
  dolly('wald-saegewerk', 18, werk(9, 5, 17), werk(4, 3.8, 14), werk(0, 1.4, 1.5), werk(-0.6, 1.3, 1.6), nurMit('streichholzwald/saegewerk:pult', 2), { about: 'ort:span' }),
  dolly('wald-schublade', 16, lade(9, 9, 30), lade(6, 8, 27), lade(3, 3, 7), lade(3, 3.2, 8), nurMit('streichholzwald/saegewerk:lade', 2.4), { about: 'person:lehrling-splint' }),
  // Unter lauter Streichhölzern passt einer auf.
  dolly('wald-feuerwache', 18, wache(22, 10, 22), wache(17, 13, 24), wache(1, 6, 0), wache(1, 8, 0), nurMit('streichholzwald/feuerwache:dienst', 1.6), { about: 'person:brandwart-löschke' }),
  dolly('wald-terrasse', 18, gasthof(8, 5, 21), gasthof(3, 3.6, 18), gasthof(-2, 1.4, 5.5), gasthof(-1.5, 1.3, 5.5), nurMit('streichholzwald/kalter-ofen:terrasse', 2, (w) => between(w, 11, 22)), { about: 'ort:kalter-ofen' }),
  dolly('wald-kragenknopf', 16, halle(17, 8, 6), halle(14, 6.5, 2), halle(1, 1.4, -2), halle(1, 1.3, -3), nurMit('streichholzwald/kragenknopf:stapeln', 1.3), { about: 'person:umlademeister-stapel' }),
  dolly('wald-span', 17, [-278, 5, 38], [-281, 4.4, 34], [-286, 8, 7], [-286, 9, 7], () => 0.8, { about: 'ort:langer-span' }),
  dolly('wald-ofen', 17, gasthof(5, 5, 24), gasthof(2, 4.2, 21.5), gasthof(0, 3.5, 0), gasthof(0, 3.5, 0), () => 1, { about: 'ort:kalter-ofen' }),
];
