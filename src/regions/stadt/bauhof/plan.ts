import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

/** Grundflächen zu den Bauwerken in index.ts, ohne Bauteile, die hoch über dem Boden liegen */
export const plan: Content = {
  blocks: [
    { x: -14, z: 55.3, ry: 0, w: 28, d: 2.7, top: 0.98, solid: true },
    { x: -24.5, z: 55.3, ry: 0, w: 6.8, d: 2.4, top: 4.9, solid: true },
    { x: 10, z: 56.35, ry: 0, w: 11.2, d: 4.3, top: 5.2, solid: true },
    { x: 2.25, z: 54.95, ry: 0, w: 1.3, d: 1.3, top: 6.2, solid: true },
    { x: -32.6, z: 56.5, ry: 0, w: 2.5, d: 2.5, top: 3.5, solid: true },
    { x: -37.4, z: 56.1, ry: 0, w: 3.2, d: 2.3, top: 1.7, solid: true },
  ],
  places: [place('bauhof', 'Bauhof', 'Hier steht alles, was gestern noch fehlte.', 'auto', [8.5, 2, 57], 2)],
};
