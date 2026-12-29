import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

export const plan: Content = {
  blocks: [
    // Schiff, Chor, Turm
    { x: -22, z: -22.1, ry: 0, w: 7, d: 9, top: 9.9, solid: true }, { x: -22, z: -28.1, ry: 0, w: 4.8, d: 3, top: 8.7, solid: true }, { x: -22, z: -15.8, ry: 0, w: 4, d: 4, top: 26.2, solid: true },
    // Brunnen, Linde mit Rundbank
    { x: -26.75, z: -14.95, ry: 0, w: 2.2, d: 2.2, top: 2.8, solid: true }, { x: 9.6, z: -16.2, ry: 0, w: 1.9, d: 1.9, top: 3.6, solid: true },
  ],
  places: [ganz(place('kirche', 'Kirche', 'Um sechs wird geläutet. Meistens pünktlich.', 'kirche', [-22, 8, -20], 1), [-26, -17.7], [0, 26.2], [-28.5, -11.8])],
  things: [{ kind: 'griff', id: 'ding:kirchenglocke', place: 'ort:kirche', name: 'Kirchenglocke', verb: 'Glocke läuten', sign: 'glocke', at: { x: -20.24, y: 1.3, z: -13.1 }, also: [{ x: -22, y: 12.8, z: -13.5 }], reach: 1.6, brass: true }],
};
