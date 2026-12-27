import type { RegionPlan } from '../contract.ts';
import { plan as katzenwarte } from './katzenwarte/plan.ts';
import { ort } from './lage.ts';
import { plots } from './plots.ts';
import { plan as umspannwerk } from './umspannwerk/plan.ts';

/**
 * Werk, Spulenhaus und Siedlung liegen westlich des Rings, die Katzenwarte östlich.
 * Ihr Wegenetz bleibt für sich, bis es am Halt einen gesicherten Übergang gibt.
 */
export const plan: RegionPlan = {
  key: 'klemmenau', plots,
  walk: {
    nodes: { halt: [292.6, 0] },
    links: [
      { a: 'werktor', b: 'spulenweg', mid: [[238, -1.4], [238, 5.6], [224, 5.6]] },
      { a: 'spulenweg', b: 'siedlung', mid: [[224, 5.6], [238, 5.6], [243.6, 8], [245.4, 21.3]] },
      { a: 'siedlungsende', b: 'halt', mid: [[291.6, 12]] },
    ],
  },
  places: [ort('klemmenau', 'Halt Klemmenau', 'Der Zug hält. Der Bahnsteig ist beantragt.', 'zug', [299, 0], 1, 2, 30)],
  districts: { 'klemmenau/umspannwerk': umspannwerk, 'klemmenau/katzenwarte': katzenwarte },
};
