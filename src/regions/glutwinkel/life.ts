import type { RegionLife } from '../contract.ts';
import { life as glasblaeserei } from './glasblaeserei/life.ts';
import { life as grosserOfen } from './grosser-ofen/life.ts';
import { life as mantelkoffer } from './mantelkoffer/life.ts';
import { SICHERUNG, toTable } from './lage.ts';

/** Tags gehört der Glutwinkel Schmiede, Lager und Wäsche, abends der Bläserei, nachts dem Ofen. */
export const life: RegionLife = {
  key: 'glutwinkel',
  // Das Feuer brennt bei Stromausfall weiter, nur die Lampen warten auf Öse.
  repair: {
    who: 'Schmiedin Öse', node: 'hofweg', stand: { at: toTable(SICHERUNG, 0, 0.75), face: [SICHERUNG.x, SICHERUNG.z] },
    note: 'drückt eine Reißzwecke fester. Das war die Sicherung', done: 'Im Glutwinkel fiel der Strom aus. Bemerkt wurde es an den Lampen, nicht an der Wärme.',
  },
  districts: { 'glutwinkel/grosser-ofen': grosserOfen, 'glutwinkel/mantelkoffer': mantelkoffer, 'glutwinkel/glasblaeserei': glasblaeserei },
};
