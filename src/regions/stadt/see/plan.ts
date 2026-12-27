import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { BENCH, HUT } from './masse.ts';

export const plan: Content = {
  blocks: [{ ...HUT, w: 5, d: 3, top: 3.6, solid: true }, { ...BENCH, w: 2, d: 0.6, top: 0.6, solid: true }],
  places: [
    place('see', 'Der See', 'Oben wird gelaufen, unten geleuchtet.', 'eis', [78, 0, 34], 1),
    place('eisloch', 'Eisloch', 'Darunter ist es tief. Nachts, sagt Ansgar, leuchtet da was.', 'eis', [61.6, 0, 39.5], 2),
  ],
};
