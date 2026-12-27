import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { FLASCHE, HOCHSITZ, KRIPPE, STOSS } from './lage.ts';

export const plan: Content = {
  blocks: [
    { ...HOCHSITZ, w: 2.3, d: 2.3, top: 5.7, solid: true },
    { ...STOSS, w: 2.7, d: 2.6, top: 1.7, solid: true },
    { ...FLASCHE, w: 2.5, d: 0.7, top: 1, solid: true },
    { ...KRIPPE, w: 2.9, d: 1.7, top: 2.6, solid: true },
  ],
  places: [
    place('fuchsbau', 'Fuchsbau', 'Riecht schwach nach Bratwurst.', 'tanne', [-71, 2, -26.5], 2),
    place('waldlichtung', 'Stille Lichtung', 'Förster Tann zählt hier Bäume. Einer macht nicht mit.', 'tanne', [-88, 1, -16.5], 2),
  ],
};
