import type { RegionLife } from '../contract.ts';
import { life as bauplaetze } from './bauplaetze/life.ts';
import { WAGEN } from './bauplaetze/lage.ts';
import { auf } from './bauplaetze/masse.ts';
import { life as rathaus } from './rathaus/life.ts';

export const life: RegionLife = {
  key: 'vorlaeufig',
  // Die Sicherung hängt unter der Lampe an der Bauwagentür. Wer am nächsten schläft, klebt sie.
  repair: {
    who: 'Leimrührerin Zäh', node: 'hof', stand: { at: auf(WAGEN, 3, 2.15), face: auf(WAGEN, 2.9, 0) }, note: 'klebt die Sicherung wieder zusammen',
    done: 'In Vorläufig war es kurz endgültig dunkel. Leimrührerin Zäh klebte den Strom wieder an.',
  },
  districts: { 'vorlaeufig/bauplaetze': bauplaetze, 'vorlaeufig/rathaus': rathaus },
};
