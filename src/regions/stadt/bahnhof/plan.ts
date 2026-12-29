import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

export const plan: Content = {
  blocks: [{ x: -12, z: 41.6, ry: 0, w: 17, d: 3.8, top: 6, solid: true }, { x: -0.9, z: 41.85, ry: 0, w: 2.2, d: 2.2, top: 3, solid: true }, { x: -24.2, z: 41.75, ry: 0, w: 4.6, d: 2.6, top: 3, solid: true }],
  places: [ganz(place('bahnhof', 'Bahnhof', 'Zwei Uhren, zwei Meinungen. Vorsteher Pfeiffer glaubt beiden.', 'bahnhof', [-12, 3, 43], 1), [-26.5, 3], [0, 7.2], [39.7, 46.5])],
};
