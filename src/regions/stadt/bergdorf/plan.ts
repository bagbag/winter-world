import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

export const plan: Content = {
  // Das Seil neben der Tafel und oben die Glocke
  things: [
    { kind: 'griff', id: 'ding:kapellenglocke', place: 'ort:bergdorf', name: 'Kapellenglocke', verb: 'Leise läuten', sign: 'glocke', at: { x: 65.5, y: 12.5, z: -22.4 }, also: [{ x: 66.8, y: 16, z: -22.6 }], reach: 1.5, brass: true },
    // Stall, Dach, Weide, das Kitz auf dem Platz und der Sonnenschirm, auf dem es landet
    { kind: 'griff', id: 'ding:ziegen', place: 'ort:bergdorf', name: 'Die Ziegen', verb: 'Zurückmeckern', sign: 'glocke', at: { x: 73.3, y: 12.2, z: -20.3 }, also: [{ x: 72.65, y: 12.2, z: -20.6 }, { x: 73.35, y: 15, z: -20.26 }, { x: 74.62, y: 11.9, z: -20.45 }, { x: 68.6, y: 11.5, z: -17.95 }, { x: 67.25, y: 14, z: -20.65 }, { x: 72.4, y: 15, z: -20.26 }], reach: 1, brass: false }],
  places: [ganz(place('bergdorf', 'Die Kapelle', 'Kleinste Glocke der Platte, größtes Selbstbewusstsein.', 'glocke', [66.8, 13.5, -25], 1), [60, 75], [11, 19], [-29, -19])],
};
