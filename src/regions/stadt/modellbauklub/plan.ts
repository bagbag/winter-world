import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

export const plan: Content = {
  places: [place('klub', 'Modellbauklub', 'Sie bauen einen Tisch nach, auf dem jemand einen Tisch nachbaut.', 'haus', [10, 3, 20.5], 2)],
};
