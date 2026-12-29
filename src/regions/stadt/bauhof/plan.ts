import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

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
  things: [
    { kind: 'griff', id: 'ding:salzturm', place: 'ort:bauhof', name: 'Salzturm', verb: 'Salz rieseln lassen', sign: 'auto', brass: false, reach: 1.3, at: { x: -19.2, y: 4.2, z: 57.1 }, also: [{ x: -19.2, y: 5.2, z: 57.1 }, { x: -19.2, y: 2.8, z: 57.9 }] },
    { kind: 'griff', id: 'ding:paketbeine', place: 'ort:bauhof', name: 'Güterschuppen', verb: 'Ans Tor klopfen', sign: 'geschenk', brass: false, reach: 1.4, at: { x: -24.5, y: 2.2, z: 57.4 }, also: [[-2.2, 2.2], [2.2, 2.2], [-2.2, 3.9], [0, 3.9], [2.2, 3.9]].map(([x, y]) => ({ x: -24.5 + x!, y: y!, z: 57.4 })) },
  ],
  places: [ganz(place('bauhof', 'Bauhof', 'Hier steht alles, was gestern noch fehlte.', 'auto', [8.5, 2, 57], 2), [4.2, 15.9], [0, 6.4], [53.7, 59.3])],
};
