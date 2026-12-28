import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  things: [{ kind: 'griff', id: 'ding:großesding', place: 'ort:pinzette', name: 'Das Große Ding', verb: 'Doch anfassen', sign: 'pinzette', at: { x: -37, y: 1.6, z: 71.6 }, also: [{ x: -37, y: 4.6, z: 71.6 }, { x: -37, y: 1.6, z: 68.8 }], reach: 2, brass: false }],
  places: [
    place('pinzette', 'Das Große Ding', 'Seit Menschengedenken im Feld. Touristisch gut erschlossen.', 'pinzette', [-37, 4, 70.2], 1),
    place('schneemann', 'Der Schneemann', 'Er wird größer. Die Kinder haben Pläne.', 'schneemann', [6, 2, 70.5], 2),
  ],
};
