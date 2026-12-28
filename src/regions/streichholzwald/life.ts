import type { RegionLife } from '../contract.ts';
import { life as feuerwache } from './feuerwache/life.ts';
import { life as kalterOfen } from './kalter-ofen/life.ts';
import { life as kragenknopf } from './kragenknopf/life.ts';
import { life as saegewerk } from './saegewerk/life.ts';

/** Erna und die beiden aus dem Werk wohnen im Gasthof und queren täglich die Landstraße. Den Zebrastreifen dort zeichnet view/table/landscape.ts aus dem Weg. */
export const life: RegionLife = {
  key: 'streichholzwald',
  districts: {
    'streichholzwald/saegewerk': saegewerk,
    'streichholzwald/feuerwache': feuerwache,
    'streichholzwald/kalter-ofen': kalterOfen,
    'streichholzwald/kragenknopf': kragenknopf,
  },
};
