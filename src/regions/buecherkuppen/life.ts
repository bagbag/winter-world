import type { RegionLife } from '../contract.ts';
import { life as aufklappbuch } from './aufklappbuch/life.ts';
import { life as bibliothek } from './bibliothek/life.ts';
import { life as buchstabenweide } from './buchstabenweide/life.ts';
import { KASTEN, life as druckerei } from './druckerei/life.ts';
import { life as papiermuehle } from './papiermuehle/life.ts';
import { life as stempelstelle } from './stempelstelle/life.ts';

export const life: RegionLife = {
  key: 'buecherkuppen',
  // Fällt der Strom aus, steht als Erstes die Presse. Deshalb schaltet sie der Setzer wieder ein.
  repair: { who: 'Setzer Blocksatz', node: 'presse', stand: KASTEN, note: 'dreht die Sicherung hinein. Bündig', done: 'In den Bücherkuppen ging das Licht wieder an. Setzer Blocksatz hat die Sicherung im Blocksatz eingedreht.' },
  districts: { 'buecherkuppen/aufklappbuch': aufklappbuch, 'buecherkuppen/buchstabenweide': buchstabenweide, 'buecherkuppen/papiermuehle': papiermuehle, 'buecherkuppen/druckerei': druckerei, 'buecherkuppen/bibliothek': bibliothek, 'buecherkuppen/stempelstelle': stempelstelle },
};
