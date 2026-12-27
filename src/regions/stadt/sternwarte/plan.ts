import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  places: [place('sternwarte', 'Sternwarte Tellerrand', 'Beobachtet das Große Auge. Das Fernrohr zeigt gerade auf dich.', 'stern', [86.4, 39, -45.4], 1)],
};
