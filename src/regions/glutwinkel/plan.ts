import type { RegionPlan } from '../contract.ts';
import { plan as glasblaeserei } from './glasblaeserei/plan.ts';
import { plan as grosserOfen } from './grosser-ofen/plan.ts';
import { ort } from './lage.ts';
import { plots } from './plots.ts';

/**
 * Der Ring trennt die Region: Ofen, Siedlung und Glasbläserei liegen nördlich, Eierkarton und Landstraße südlich.
 * Beide Wegenetze bleiben getrennt, bis es am Halt einen gesicherten Übergang gibt.
 */
export const plan: RegionPlan = {
  key: 'glutwinkel', plots,
  walk: {
    nodes: { halt: [285, -142.6], landstraße: [258.5, -107.5] },
    links: [{ a: 'halt', b: 'ofenhof' }, { a: 'halt', b: 'glashof' }, { a: 'landstraße', b: 'lager', mid: [[277, -111.2], [296, -112.6]] }],
  },
  places: [ort('glutwinkel', 'Halt Glutwinkel', 'Hier steigen alle aus, die kalte Füße haben.', 'zug', [285, -139], 1, 2, 30)],
  districts: { 'glutwinkel/grosser-ofen': grosserOfen, 'glutwinkel/glasblaeserei': glasblaeserei },
};
