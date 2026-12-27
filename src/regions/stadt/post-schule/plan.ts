import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

/** Grundflächen zu den Bauwerken in index.ts */
export const plan: Content = {
  blocks: [
    // Wunschpost: vorn schmal, nach Osten tiefer; Wunschkasten
    { x: 13.75, z: -3.85, ry: 0, w: 1.7, d: 1.1, top: 2.5, solid: true },
    { x: 15.45, z: -4.2, ry: 0, w: 1.8, d: 1.8, top: 2.5, solid: true },
    { x: 11.88, z: -3.44, ry: 0.44, w: 1.1, d: 0.62, top: 2.1, solid: true },
    // Klassenzimmer steht auf Stiften, darunter Regal und Räder; Lineal, Schneefiguren, Schneeburg
    { x: -40.25, z: -4.2, ry: 0, w: 1.9, d: 2.6, top: 4.2, solid: true },
    { x: -39.05, z: -3.8, ry: 0, w: 0.56, d: 3.4, top: 2.1, solid: true },
    { x: -40.4, z: -2.05, ry: 0, w: 1.5, d: 0.66, top: 1.4, solid: true },
    { x: -38.3, z: -1.64, ry: 0, w: 0.9, d: 0.6, top: 0.6, solid: true },
    { x: -36.15, z: -4.75, ry: 0, w: 1.4, d: 1.2, top: 0.6, solid: true },
  ],
  places: [
    place('post', 'Post', 'Zwei Schalter, einer davon zur Zierde.', 'brief', [12, 3, -7.5], 2),
  ],
};
