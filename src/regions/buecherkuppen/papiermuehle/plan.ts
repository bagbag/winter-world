import type { Spot } from '../../../contract.ts';
import type { Content } from '../../contract.ts';
import { block, ebene, place, punkt, schraege } from '../ort.ts';
import { STAND as BIBLIOTHEK } from '../bibliothek/masse.ts';
import { AUFSTIEG, RAD, BANKTREPPE as T1, HOCHSTAPEL, LAUF, STAND } from './masse.ts';
import { ganz } from '../../umriss.ts';

const { papiermuehle: M, fall: F, papierlager: L, hochstapel: H, buchtunnel: T } = STAND, { h, h1, h2, podest, b } = HOCHSTAPEL;
const RAMPE = BIBLIOTHEK.fliegerrampe;

const am = (u: number, y: number, v: number): Spot => { const [x, z] = punkt(M, u, v); return { x, y: M.y + y, z }; };
/** Mühle, Fall, Lager, Hochstapel und Buchtunnel. Die Fliegerrampe baut die Bibliothek; ihr Platz oben auf dem Stapel gehört hierher. */
export const plan: Content = {
  blocks: [
    // Mühle: Haus, Fundament, Rad
    block(M, [-5.7, 5.2, -4.5, 2.2], 10), block(M, [-5.95, 6.65, -5, 5.2], 1.1, false), block(M, [-12.2, -6.2, -1.3, 2.5], 6.4),
    // Fall: drei Stufen, Flanken links und rechts, Rinne auf Böcken
    block(F, [-6, 6, -14.4, 0], 7.2), block(F, [-5.4, 5.4, -14.4, -4.4], 14), block(F, [-5.1, 5.1, -14.6, -8.2], 22),
    block(F, [-14.8, -6.4, -10.1, -1.1], 4.4), block(F, [-14.5, -5.9, -14.4, -6.8], 11.2), block(F, [6.5, 15.3, -11.4, -1.4], 9.4), block(F, [5.9, 14.7, -14.6, -8.6], 16.8),
    block(F, [-1.8, 1.8, 0, 10.2], 7.2, false), block(F, [T1.x, T1.x + T1.lang, T1.z - T1.b / 2, T1.z + T1.b / 2], T1.h, false),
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
    ebene(F, [1.9, T1.x + T1.podest, -4.4, T1.z + T1.b / 2], T1.h), schraege(F, [T1.x + T1.podest, T1.x + T1.lang, T1.z - T1.b / 2, T1.z + T1.b / 2], 'x', T1.h, 0),
    ebene(H, [9.5 - podest, 9.5, 10.4, 12.65], h1), schraege(H, [9.5 - LAUF, 9.5 - podest, 10.95, 12.65], 'x', 0, h1),
    ebene(H, [-7.2, -7 + podest, 6.25, 6.25 + b], h2), schraege(H, [-7 + podest, -7 + LAUF, 6.25, 6.25 + b], 'x', h2, h1),
    ebene(H, [-7.2 - b, -7, 5.6 - podest, 5.7], h), schraege(H, [-7.2 - b, -7.2, 5.6 - LAUF, 5.6 - podest], 'z', h2, h),
    ebene(RAMPE, [-6.8, 6.8, -5, 4.8], 0.3), ebene(RAMPE, [-5.3, -3.1, 4.8, 5.6], 0.15),
    ebene(H, [-7, 7, -5.2, 5.8], h), ebene(H, [-7, 9.5, 5.8, 10.5], h1), ebene(H, [-11.2, -7.2, -7, 8.3], h2),
  ],
  walk: {
    nodes: {
      'mühlentreppe': punkt(M, 3.7, 8.4), 'mühle': punkt(M, 3.7, 4.2), lagertreppe: punkt(L, -3.3, 9), lager: punkt(L, -1.6, 3.7),
      stapelfuß: punkt(H, AUFSTIEG[0][0], AUFSTIEG[0][2]), fallblick: punkt(F, 5.3, -0.45),
      // Vor den Bögen des Buchtunnels. Hindurch geht niemand: Neben dem Zug bleibt drinnen nur eine Schulterbreite.
      zugfenster: punkt(T, 0, 8.6),
    },
    links: [
      { a: 'kreuzung', b: 'mühlentreppe' }, { a: 'gabel', b: 'mühlentreppe' }, { a: 'mühlentreppe', b: 'mühle' }, { a: 'kreuzung', b: 'lagertreppe' }, { a: 'lagertreppe', b: 'lager', mid: [punkt(L, -3.3, 5.4)] },
      // Drüben auf der Südseite des Rings, zwischen Landstraße und Gleis
      { a: 'landstraße', b: 'zugfenster', mid: [[-209, -119.5], [-196, -124], [-178, -132], [-168, -143]] },
      // Zwischen Mühle und Lager hindurch, unter der Wäscheleine
      { a: 'mühlentreppe', b: 'hinterweg', mid: [[-253.2, -149.6]] }, { a: 'hinterweg', b: 'stapelfuß' },
      { a: 'hinterweg', b: 'fallblick', mid: [punkt(F, T1.x + T1.lang + 0.8, T1.z), punkt(F, T1.x + 0.2, T1.z)] },
      { a: 'stapelfuß', b: 'fliegerrampe', mid: AUFSTIEG.slice(1).map(([u, , v]) => punkt(H, u, v)) },
    ],
  },
  things: [{
    kind: 'griff', id: 'ding:papierrad', place: 'ort:papiermühle', name: 'Mühlrad aus Papier', verb: 'Mühlrad anstupsen', sign: 'buch', brass: false, reach: 3.4,
    at: am(RAD.x, RAD.y, 3.4), also: [am(RAD.x, RAD.y + 2.4, 3.4), am(-13, RAD.y, RAD.z)],
  }],
  places: [
    ganz(place('papiermühle', 'Büttens Papiermühle', 'Jedes Blatt wird einzeln geschöpft und persönlich verabschiedet.', 'buch', M, 5, 1, 30), [-272, -241], [0, 12.2], [-163, -150]),
    ganz(place('lesebändchenfall', 'Lesebändchen-Fall', 'Fällt seit dem ersten Kapitel. Wer die Stelle sucht: Sie ist weiter oben.', 'buch', F, 11, 2, 40), [-280, -259], [0.3, 22.4], [-181, -156]),
    ganz(place('fliegerrampe', 'Fliegerrampe', 'Zielt genau. Trifft genau das Dach daneben.', 'brief', RAMPE, 2, 1, 40), [-259, -236], [14, 30.3], [-197, -170]),
    ganz(place('buchtunnel', 'Buchtunnel', 'Ein Reiseroman in einem Zug. Bitte während der Fahrt nicht zuschlagen.', 'zug', T, 3, 2), [-175.7, -154], [0, 5.9], [-161.9, -147.7]),
  ],
};
