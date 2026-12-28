import type { RegionLife } from '../contract.ts';
import { life as baumschule } from './baumschule/life.ts';
import { life as feuerwache } from './feuerwache/life.ts';
import { life as kalterOfen } from './kalter-ofen/life.ts';
import { life as kragenknopf } from './kragenknopf/life.ts';
import { life as saegewerk } from './saegewerk/life.ts';

/** Erna und die beiden aus dem Werk wohnen im Gasthof und queren täglich die Landstraße. Den Zebrastreifen dort zeichnet view/table/landscape.ts aus dem Weg. */
export const life: RegionLife = {
  key: 'streichholzwald',
  repair: {
    who: 'Brandwart Löschke', node: 'tor', stand: { at: [-273.05, -10.25], face: [-273.05, -11] },
    note: 'dreht die Sicherung ein. Im Dunkeln, ohne Streichholz', done: 'Im Streichholzwald ging das Licht wieder an. Brandwart Löschke hat im Dunkeln kein einziges Streichholz angezündet.',
  },
  districts: {
    'streichholzwald/saegewerk': saegewerk,
    'streichholzwald/baumschule': baumschule, 'streichholzwald/feuerwache': feuerwache,
    'streichholzwald/kalter-ofen': kalterOfen,
    'streichholzwald/kragenknopf': kragenknopf,
  },
};
