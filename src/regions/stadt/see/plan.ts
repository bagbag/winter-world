import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { BENCH, HUT } from './masse.ts';
import { ganz } from '../../umriss.ts';

export const plan: Content = {
  blocks: [{ ...HUT, w: 5, d: 3, top: 3.6, solid: true }, { ...BENCH, w: 2, d: 0.6, top: 0.6, solid: true }],
  // Die Schnur im Eisloch, die Rute und die Reihe der Stiefel. Das Eis liegt auf −0,28.
  things: [{ kind: 'griff', id: 'ding:angel', place: 'ort:eisloch', name: 'Ansgars Angel', verb: 'An der Schnur zupfen', sign: 'eis', at: { x: 61.5, y: -0.03, z: 39.4 }, also: [{ x: 61.2, y: 0.62, z: 39.1 }, { x: 61.45, y: -0.08, z: 38 }], reach: 0.8, brass: false }],
  places: [
    ganz(place('see', 'Der See', 'Oben wird gelaufen, unten geleuchtet.', 'eis', [78, 0, 34], 1), [60, 99], [-0.4, 4.5], [16, 47]),
    ganz(place('eisloch', 'Eisloch', 'Darunter ist es tief. Nachts, sagt Ansgar, leuchtet da was.', 'eis', [61.6, 0, 39.5], 2), [57, 66], [0, 3.5], [36, 43]),
  ],
};
