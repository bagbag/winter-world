import type { RegionPlan } from '../contract.ts';
import { plan as katzenwarte } from './katzenwarte/plan.ts';
import { plan as ladestation } from './ladestation/plan.ts';
import { blocks, decks } from './land/plan.ts';
import { BEIN, HOCH, QUARZ, TAKTGEBER } from './land/lage.ts';
import { PLATINE, ort } from './lage.ts';
import { land, plots } from './plots.ts';
import { HAUPTSCHALTER, LEITWARTE } from './umspannwerk/lage.ts';
import { plan as umspannwerk } from './umspannwerk/plan.ts';
import { ganz } from '../umriss.ts';

/**
 * Werk, Spulenhaus und Siedlung liegen westlich des Rings, die Katzenwarte östlich.
 * Hinüber führt am Halt ein Übergang mit Schranke; diesen Weg nennt `regions/network.ts`. Was zwischen den Arealen steht, liegt in `land`.
 * Über die Landstraßen geht es nur an zwei Stellen: beim Werktor (x 238) und vor der Siedlung (z 21,3).
 * Beide Wege führen lange gerade auf die Fahrbahn zu: Autos halten für jeden, der auf sie zugeht, und wer erst am Rand einbiegt, überrascht sie.
 */
export const plan: RegionPlan = {
  key: 'klemmenau', plots, budget: land, blocks, decks,
  walk: {
    nodes: { halt: [292.6, 0], übergang: [238, 7.4], straßenrand: [241.8, 21.3] },
    links: [
      { a: 'werktor', b: 'übergang', mid: [[238, -1.4]] }, { a: 'übergang', b: 'spulenweg', mid: [[224.4, 7.2]] },
      { a: 'übergang', b: 'straßenrand', mid: [[242.6, 7.5], [243.7, 10], [243, 17]] }, { a: 'straßenrand', b: 'siedlung' },
      { a: 'siedlungsende', b: 'halt', mid: [[291.6, 12]] },
    ],
  },
  places: [ganz(ort('klemmenau', 'Halt Klemmenau', 'Der Bahnsteig ist ein Steckbrett. An Anschlüssen fehlt es nicht.', 'zug', [299, 0], 1, 2, 30), [291, 300], [0, 4.2], [-8, 0]), ganz(ort('taktgeber', 'Der Taktgeber', 'Eine Uhr mit Schwanz. Ohne sie wüsste hier keiner, wann jetzt ist.', 'uhr', [QUARZ.x, QUARZ.z], 7, 2, 24), [180, 192], [1.4, 12.5], [11, 18])],
  things: [{
    kind: 'griff', id: 'ding:hauptschalter', place: 'ort:umspannwerk', name: 'Hauptschalter', verb: 'Am Hauptschalter ziehen', sign: 'blitz', brass: true, reach: 1.8,
    at: { x: LEITWARTE.x + HAUPTSCHALTER[0], y: PLATINE + 2, z: LEITWARTE.z + HAUPTSCHALTER[1] + 1.1 },
  }, {
    kind: 'griff', id: TAKTGEBER, place: 'ort:taktgeber', name: 'Taktgeber', verb: 'Schwanz anstupsen', sign: 'uhr', brass: true, reach: 2.4,
    at: { x: QUARZ.x, y: PLATINE + 1.4, z: QUARZ.z + 1.6 }, also: [{ x: QUARZ.x, y: PLATINE + BEIN + HOCH / 2, z: QUARZ.z + 1.6 }],
  }],
  districts: { 'klemmenau/umspannwerk': umspannwerk, 'klemmenau/katzenwarte': katzenwarte, 'klemmenau/ladestation': ladestation },
};
