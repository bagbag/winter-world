import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  // Das Seil neben der Tafel und oben die Glocke
  things: [{ kind: 'griff', id: 'ding:kapellenglocke', place: 'ort:bergdorf', name: 'Kapellenglocke', verb: 'Leise läuten', sign: 'glocke', at: { x: 65.5, y: 12.5, z: -22.4 }, also: [{ x: 66.8, y: 16, z: -22.6 }], reach: 1.5, brass: true }],
  places: [place('bergdorf', 'Die Kapelle', 'Kleinste Glocke der Platte, größtes Selbstbewusstsein.', 'glocke', [66.8, 13.5, -25], 1)],
};
