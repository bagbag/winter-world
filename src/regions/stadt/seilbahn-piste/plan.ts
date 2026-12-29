import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

export const plan: Content = {
  blocks: [
    { x: 58, z: 0, ry: 0, w: 5.3, d: 5.8, top: 7.2, solid: true },
    { x: 61.5, z: 0.2, ry: 0, w: 1.1, d: 1.3, top: 5.4, solid: true },
    { x: 105.25, z: -2.4, ry: -Math.PI / 2, w: 4.1, d: 3.4, top: 4.6, solid: true },
  ],
  places: [ganz(place('seilbahn', 'Seilbahn', 'Die Gondeln halten nie. Man steigt im Vorbeifahren ein.', 'gondel', [58, 3, 0.4], 1), [55.4, 61.6], [0, 7.2], [-2.9, 3.3])],
};
