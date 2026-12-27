import type { Content } from '../../contract.ts';
import { block, ebene, place, punkt } from '../ort.ts';
import { STAND } from './masse.ts';

const { bibliothek: B, schule: S } = STAND;
/** Bibliothek und Schule. Ort, Weg und Grundfläche der Fliegerrampe stehen im Plan der Papiermühle, auf deren Grund sie steht. */
export const plan: Content = {
  blocks: [
    block(B, [-7.3, 7.3, -5.7, 4.6], 10.8), block(B, [-5.2, -3, 5.8, 6.4], 1.1), block(B, [3.9, 5.3, 5.4, 6.1], 1.25),
    // Schulhaus, Glockenturm aus einem Bleistift
    block(S, [-4.3, 4.3, -3.1, 3.1], 5.5), block(S, [-5.5, -4, 0.5, 2], 10.4),
  ],
  decks: [ebene(B, [-7.3, 7.3, -4.7, 4.5], 0.42), ebene(B, [-1.8, 1.8, 4.5, 5.57], 0.24), ebene(B, [-2.2, 2.2, 5.57, 6.3], 0.12)],
  walk: {
    nodes: { eingang: punkt(B, 0, 7.2), lesesaal: punkt(B, 0, 3), schultor: punkt(S, 0.4, 12.8), schulhof: punkt(S, 0.4, 8) },
    links: [
      { a: 'kreuzung', b: 'eingang', mid: [[-262, -146.8], [-268.5, -138.5], [-272, -132.3]] }, { a: 'eingang', b: 'lesesaal' },
      { a: 'eingang', b: 'schultor', mid: [[-287, -130.3], [-292, -128.6]] }, { a: 'schultor', b: 'schulhof' },
    ],
  },
  places: [
    place('bibliothek', 'Bibliothek Stille Auflage', 'Bitte leise. Berichtigt: sehr leise.', 'buch', B, 4, 1, 28),
    place('dorfschule', 'Dorfschule Eselsohr', 'Eins und eins ist zwei. Ungefähr. Geprüft von Bruder Fußnote.', 'glocke', S, 3, 2),
  ],
};
