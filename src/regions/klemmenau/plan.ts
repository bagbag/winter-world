import type { RegionPlan } from '../contract.ts';
import { plan as katzenwarte } from './katzenwarte/plan.ts';
import { blocks, decks } from './land/plan.ts';
import { ort } from './lage.ts';
import { land, plots } from './plots.ts';
import { plan as umspannwerk } from './umspannwerk/plan.ts';

/**
 * Werk, Spulenhaus und Siedlung liegen westlich des Rings, die Katzenwarte östlich.
 * Hinüber führt am Halt ein Übergang mit Schranke; diesen Weg nennt `regions/network.ts`. Was zwischen den Arealen steht, liegt in `land`.
 * Über die Landstraßen geht es nur an zwei Stellen: beim Werktor (x 238) und vor der Siedlung (z 21,3).
 */
export const plan: RegionPlan = {
  key: 'klemmenau', plots, budget: land, blocks, decks,
  walk: {
    nodes: { halt: [292.6, 0], übergang: [238, 5.6], straßenrand: [245.4, 21.3] },
    links: [
      { a: 'werktor', b: 'übergang', mid: [[238, -1.4]] }, { a: 'übergang', b: 'spulenweg', mid: [[224, 5.6]] },
      { a: 'übergang', b: 'straßenrand', mid: [[243.6, 8]] }, { a: 'straßenrand', b: 'siedlung' },
      { a: 'siedlungsende', b: 'halt', mid: [[291.6, 12]] },
    ],
  },
  places: [ort('klemmenau', 'Halt Klemmenau', 'Der Bahnsteig ist ein Steckbrett. An Anschlüssen fehlt es nicht.', 'zug', [299, 0], 1, 2, 30)],
  districts: { 'klemmenau/umspannwerk': umspannwerk, 'klemmenau/katzenwarte': katzenwarte },
};
