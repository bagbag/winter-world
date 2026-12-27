import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  places: [
    place('pinzette', 'Das Große Ding', 'Seit Menschengedenken im Feld. Touristisch gut erschlossen.', 'pinzette', [-37, 4, 70.2], 1),
    place('schneemann', 'Der Schneemann', 'Er wird größer. Die Kinder haben Pläne.', 'schneemann', [6, 2, 70.5], 2),
  ],
};
