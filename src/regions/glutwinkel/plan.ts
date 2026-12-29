import type { RegionPlan } from '../contract.ts';
import { klein } from '../plot.ts';
import { plan as glasblaeserei } from './glasblaeserei/plan.ts';
import { plan as grosserOfen } from './grosser-ofen/plan.ts';
import { ort } from './lage.ts';
import { land } from './land/plan.ts';
import { plan as mantelkoffer } from './mantelkoffer/plan.ts';
import { plots } from './plots.ts';
import { ganz } from '../umriss.ts';

/** Der Ring trennt die Region: Ofen, Siedlung und Glasbläserei liegen nördlich, Geschirrhausen, Eierkarton und Landstraße südlich. Hinüber geht es am Halt. */
export const plan: RegionPlan = {
  ...land, key: 'glutwinkel', plots,
  /** Höchstens 15.000 der Dreiecke gehören dem Fernbild, der Rest läuft über `near`. */
  budget: { ...klein, lamps: 12 },
  trail: { color: 0x8d857d, width: 1.5 },
  walk: {
    nodes: { halt: [285, -142.6], landstraße: [258.5, -107.5], ...land.walk?.nodes },
    links: [{ a: 'halt', b: 'ofenhof' }, { a: 'halt', b: 'glashof' }, { a: 'landstraße', b: 'lager', mid: [[277, -111.2], [296, -112.6]] }, ...(land.walk?.links ?? [])],
  },
  places: [ganz(ort('glutwinkel', 'Halt Glutwinkel', 'Hier steigen alle aus, die kalte Füße haben.', 'zug', [285, -139], 1, 2, 30), [279, 291], [0, 2.9], [-143.4, -138]), ...land.places],
  districts: { 'glutwinkel/grosser-ofen': grosserOfen, 'glutwinkel/mantelkoffer': mantelkoffer, 'glutwinkel/glasblaeserei': glasblaeserei },
};
