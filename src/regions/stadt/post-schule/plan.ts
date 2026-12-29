import type { Spot } from '../../../contract.ts';
import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { FIGUREN } from './figurenspiel.ts';
import { ganz } from '../../umriss.ts';

/** Rund um den Wunschkasten und an seinem Looping, immer knapp davor. Kurzer Fang: Wer davorsteht, geht vor. */
const kasten: readonly Spot[] = [
  { x: 12.07, y: 1.45, z: -3.03 }, { x: 12.07, y: 0.8, z: -3.03 }, { x: 11.6, y: 1.1, z: -2.85 }, { x: 12.5, y: 1.1, z: -3.25 }, { x: 11.88, y: 2.25, z: -3.44 }, { x: 11.2, y: 1.2, z: -3.2 },
  { x: 11.95, y: 2.8, z: -3.4 }, { x: 13, y: 3.1, z: -3.7 }, { x: 13.55, y: 3.05, z: -3.7 }, { x: 13.55, y: 3.95, z: -3.85 }, { x: 13.1, y: 3.5, z: -3.85 }, { x: 14.0, y: 3.5, z: -3.75 },
];

/** Vor den drei Figuren des Wettbewerbs */
const figuren: readonly Spot[] = [{ x: -38.32, y: 0.25, z: -1.35 }, { x: -40, y: 0.6, z: -1.7 }, { x: -40.8, y: 0.6, z: -1.7 }, { x: -39.2, y: 0.4, z: -1.5 }];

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
  things: [
    { kind: 'griff', id: 'ding:wunschkasten', place: 'ort:post', name: 'Wunschkasten', verb: 'Einen Brief einwerfen', sign: 'brief', at: kasten[0]!, also: kasten.slice(1), reach: 0.75, brass: false },
    { kind: 'griff', id: FIGUREN.id, place: 'ort:kirche', name: 'Schneefiguren', verb: 'Beim Wettbewerb zuschauen', sign: 'schneemann', at: figuren[0]!, also: figuren.slice(1), reach: 0.75, brass: false },
  ],
  places: [
    ganz(place('post', 'Post', 'Zwei Schalter, einer davon zur Zierde.', 'brief', [12, 3, -7.5], 2), [7.6, 16.4], [0, 8.8], [-13, -3]),
  ],
};
