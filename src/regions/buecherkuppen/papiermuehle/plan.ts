import type { Content } from '../../contract.ts';
import { block, ebene, place, punkt, schraege } from '../ort.ts';
import { STAND as BIBLIOTHEK } from '../bibliothek/masse.ts';
import { AUFSTIEG, HOCHSTAPEL, LAUF, STAND } from './masse.ts';

const { papiermuehle: M, fall: F, papierlager: L, hochstapel: H, buchtunnel: T } = STAND, { h, h1, h2, podest, b } = HOCHSTAPEL;
const RAMPE = BIBLIOTHEK.fliegerrampe;

/** Mühle, Fall, Lager, Hochstapel und Buchtunnel. Die Fliegerrampe baut die Bibliothek; ihr Platz oben auf dem Stapel gehört hierher. */
export const plan: Content = {
  blocks: [
    // Mühle: Haus, Fundament, Rad
    block(M, [-5.7, 5.2, -4.5, 2.2], 10), block(M, [-5.95, 6.65, -5, 5.2], 1.1, false), block(M, [-12.2, -6.2, -1.3, 2.5], 6.4),
    // Fall: drei Stufen, Flanken links und rechts, Rinne auf Böcken
    block(F, [-6, 6, -14.4, 0], 7.2), block(F, [-5.4, 5.4, -14.4, -4.4], 14), block(F, [-5.1, 5.1, -14.6, -8.2], 22),
    block(F, [-14.8, -6.4, -10.1, -1.1], 4.4), block(F, [-14.5, -5.9, -14.4, -6.8], 11.2), block(F, [6.5, 15.3, -11.4, -1.4], 9.4), block(F, [5.9, 14.7, -14.6, -8.6], 16.8),
    block(F, [-1.8, 1.8, 0, 10.2], 7.2, false),
    // Lager: Schuber, Rampe, Kran
    block(L, [-4.1, 4.1, -2.7, 2.7], 4.8), block(L, [-4.3, 5.1, 2.5, 6.4], 0.95, false), block(L, [4.55, 7, 3.9, 5.4], 6.2),
    // Hochstapel: Turm, vordere und linke Wand, Treppe davor; oben Falz' Dachflieger
    block(H, [-7, 7, -5.2, 5.8], h), block(H, [-7, 9.5, 6.3, 10.5], h1), block(H, [-11.2, -7.2, -7, 8.3], h2), block(H, [9.5 - LAUF, 9.5, 10.95, 12.65], h1, false), block(RAMPE, [-5.5, 1.6, -5, 1.6], 4.3),
    block(T, [-10, 10, -5.5, 5.5], 5.8),
  ],
  // Es gilt der erste Treffer: Treppen und Aufbauten stehen vor dem, worauf sie liegen.
  decks: [
    ebene(M, [-5.95, 6.65, -5, 5.2], 1.1), schraege(M, [2.4, 5, 5.2, 7.5], 'z', 1.1, 0),
    ebene(L, [-4.3, 5.1, 2.5, 6.5], 0.95), schraege(L, [-4.2, -2.4, 6.5, 8.15], 'z', 0.95, 0),
    ebene(H, [9.5 - podest, 9.5, 10.4, 12.65], h1), schraege(H, [9.5 - LAUF, 9.5 - podest, 10.95, 12.65], 'x', 0, h1),
    ebene(H, [-7.2, -7 + podest, 6.25, 6.25 + b], h2), schraege(H, [-7 + podest, -7 + LAUF, 6.25, 6.25 + b], 'x', h2, h1),
    ebene(H, [-7.2 - b, -7, 5.6 - podest, 5.7], h), schraege(H, [-7.2 - b, -7.2, 5.6 - LAUF, 5.6 - podest], 'z', h2, h),
    ebene(RAMPE, [-6.8, 6.8, -5, 4.8], 0.3), ebene(RAMPE, [-5.3, -3.1, 4.8, 5.6], 0.15),
    ebene(H, [-7, 7, -5.2, 5.8], h), ebene(H, [-7, 9.5, 5.8, 10.5], h1), ebene(H, [-11.2, -7.2, -7, 8.3], h2),
  ],
  walk: {
    nodes: {
      'mühlentreppe': punkt(M, 3.7, 8.4), 'mühle': punkt(M, 3.7, 4.2), lagertreppe: punkt(L, -3.3, 9), lager: punkt(L, -1.6, 3.7),
      stapelfuß: punkt(H, AUFSTIEG[0][0], AUFSTIEG[0][2]), fliegerrampe: punkt(H, -4.2, 4.2),
    },
    links: [
      { a: 'kreuzung', b: 'mühlentreppe' }, { a: 'mühlentreppe', b: 'mühle' }, { a: 'kreuzung', b: 'lagertreppe' }, { a: 'lagertreppe', b: 'lager', mid: [punkt(L, -3.3, 5.4)] },
      // Zwischen Mühle und Lager hindurch, unter der Wäscheleine
      { a: 'mühlentreppe', b: 'stapelfuß', mid: [[-253.2, -149.6], [-253.2, -163]] },
      { a: 'stapelfuß', b: 'fliegerrampe', mid: AUFSTIEG.slice(1).map(([u, , v]) => punkt(H, u, v)) },
    ],
  },
  places: [
    place('papiermühle', 'Büttens Papiermühle', 'Jedes Blatt wird einzeln geschöpft und persönlich verabschiedet.', 'buch', M, 5, 1, 30),
    place('lesebändchenfall', 'Lesebändchen-Fall', 'Fällt seit dem ersten Kapitel. Wer die Stelle sucht: Sie ist weiter oben.', 'buch', F, 11, 2, 40),
    place('fliegerrampe', 'Fliegerrampe', 'Zielt genau. Trifft genau das Dach daneben.', 'brief', RAMPE, 2, 1, 40),
    place('buchtunnel', 'Buchtunnel', 'Ein Reiseroman in einem Zug. Bitte während der Fahrt nicht zuschlagen.', 'zug', T, 3, 2),
  ],
};
