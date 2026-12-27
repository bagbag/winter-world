import { clamp } from '../../../core/math.ts';
import type { Content, Deck } from '../../contract.ts';
import { place } from '../ort.ts';
import { DECK, LAND, STEG, X0, X1, Z1 } from './masse.ts';

/** Fläche im Modell des Mehlstegs auf den Tisch gelegt; `height` bekommt den Abstand von der Kaikante. */
const pier = (x0: number, x1: number, z0: number, z1: number, height: (out: number) => number): Deck =>
  ({ area: { x: STEG.x + (z0 + z1) / 2, z: STEG.z - (x0 + x1) / 2, ry: STEG.ry, w: x1 - x0, d: z1 - z0 }, height: (x) => STEG.y + height(x - STEG.x) });

/** Grundflächen zu den Bauwerken in index.ts */
export const plan: Content = {
  blocks: [
    { x: -190, z: 122, ry: 0.22, w: 7.2, d: 7.2, top: 13.6, solid: true },
    { x: -175, z: 126.4, ry: 0.04, w: 7.6, d: 7.8, top: 11.3, solid: true },
    { x: -157.2, z: 124.4, ry: -0.16, w: 9.2, d: 11.6, top: 11.9, solid: true },
    { x: -182.5, z: 131.2, ry: 0.15, w: 2.8, d: 0.9, top: 4.7, solid: true },
    { x: -136.75, z: 141.35, ry: STEG.ry, w: 5.5, d: 3.4, top: 4.1, solid: true },
  ],
  // Treppe vor Steg: Wo sich Flächen überdecken, gilt die erste.
  decks: [
    pier(0.94, 2.3, 0.05, 5.7, (out) => LAND + (DECK - LAND) * clamp(out / 5.65)),
    pier(X0, X1, 0.05, Z1, () => DECK),
    pier(-4.7, 3.9, -6.3, 0.05, () => LAND),
  ],
  walk: {
    nodes: {
      hof: [-182, 134.6], windtafel: [-182.2, 133], ritsch: [-189, 127.2], ratsch: [-174.8, 132.3], rutsch: [-160.6, 131.6],
      stegkopf: [-134, 138.38], treppe: [-126.8, 138.38], stegbank: [-120.2, 138.3], mehlsteg: [-122.5, 140.4],
    },
    links: [
      { a: 'mühlweg', b: 'hof' }, { a: 'hof', b: 'windtafel' }, { a: 'hof', b: 'ritsch', mid: [[-187.5, 132]] }, { a: 'hof', b: 'ratsch' }, { a: 'ratsch', b: 'rutsch', mid: [[-167, 133.6]] },
      { a: 'rutsch', b: 'stegkopf', mid: [[-158, 134.4], [-148, 137], [-136.5, 137.3]] },
      { a: 'stegkopf', b: 'treppe' }, { a: 'treppe', b: 'mehlsteg' }, { a: 'mehlsteg', b: 'stegbank' },
    ],
  },
  places: [
    place('muehlen', 'Ritsch, Ratsch und Rutsch', 'Drei Mühlen, drei Meinungen über den Wind.', 'windmühle', [-175, 6, 126], 1),
    place('mehlsteg', 'Mehlsteg', 'Hier fährt das Mehl zur See. Bitte nicht pusten.', 'schiff', [-136, 1, 140], 2),
  ],
};
