import type { Content } from '../../contract.ts';
import { at, deck, place } from '../ort.ts';
import { HOF, LAGE } from './masse.ts';
import { ganz } from '../../umriss.ts';

const [X, Y, Z] = HOF;
const V = LAGE.verladung, K = LAGE.kaue, F = LAGE.drahtfenster;
const [kx, kz] = at(K, 0, -0.2), [vx, vz] = at(V, 0, -0.5);

/** Grundflächen zu den Bauwerken in index.ts, ohne Bauteile, die hoch über dem Boden liegen */
export const plan: Content = {
  blocks: [
    // Gipsbuckel beiderseits des Stollenmunds und dahinter
    { x: X - 7.4, z: Z - 6.5, ry: 0, w: 8.2, d: 13, top: 9, solid: true },
    { x: X + 7.4, z: Z - 6.5, ry: 0, w: 8.2, d: 13, top: 9, solid: true },
    { x: X, z: Z - 12.5, ry: 0, w: 21, d: 7, top: 10.6, solid: true },
    // Der Gips über dem Stollenmund
    { x: X, z: Z - 5.5, ry: 0, w: 21, d: 11, base: Y + 6.8, top: 4.2, solid: false },
    { x: LAGE.turm[0], z: LAGE.turm[2], ry: 0, w: 5, d: 5, top: 15, solid: true },
    { x: LAGE.turm[0] + 8.4, z: LAGE.turm[2], ry: 0, w: 3, d: 3, top: 7, solid: true },
    { x: LAGE.siebhaus[0], z: LAGE.siebhaus[2], ry: 0, w: 5.8, d: 4.2, top: 8.4, solid: true },
    { x: LAGE.siebhaus[0] + 5.2, z: LAGE.siebhaus[2] + 3.3, ry: 0, w: 2.2, d: 2.2, top: 1.2, solid: true },
    { x: LAGE.haufen[0], z: LAGE.haufen[2], ry: 0, w: 7.4, d: 7.4, top: 3, solid: true },
    { x: vx, z: vz, ry: V[3], w: 10.4, d: 3.6, top: 0.68, solid: false },
    { x: kx, z: kz, ry: K[3], w: 7.2, d: 4.6, top: 5, solid: true },
    { x: F[0], z: F[2] - 5, ry: 0, w: 17, d: 9, top: 9, solid: true },
    { x: F[0], z: F[2] + 3.1, ry: 0, w: 4.6, d: 1.4, top: 0.47, solid: false },
  ],
  decks: [
    deck(V, -5.3, 5.3, -2.4, 1.4, () => 0.68),
    // zwei Stufen vom Hof auf den Bahnsteig
    deck(V, 3, 4.8, 1.4, 2.2, (_, v) => (v > 1.8 ? 0.24 : 0.46)),
    deck(LAGE.siebhaus, -2.7, 2.7, -1.9, 2.1, () => 0.32),
    deck(K, -3.7, 3.7, -2.2, 2.3, () => 0.12),
    deck(F, -2.4, 2.4, 2.4, 3.8, () => 0.47),
  ],
  walk: {
    nodes: {
      hof: [X - 11, Z + 11.8], mund: [X + 3.6, Z + 3.4], horchplatz: [X + 5, Z + 2.4], kaue: at(K, 0, 4.6), packtisch: [X - 23.4, Z + 7], turm: [X - 11, Z + 6.5], trichter: [X - 17.4, Z + 6.4],
      treppe: at(V, 4.4, 2.8), bahnsteig: at(V, 3.9, 0), drahtfenster: [F[0], F[2] + 5.6], steg: [F[0], F[2] + 3.1],
    },
    links: [
      { a: 'weggabel', b: 'hof', mid: [[60, -127.4]] },
      { a: 'weggabel', b: 'packtisch', mid: [[56, -131], [62, Z + 7.8], [X - 24.4, Z + 7.7]] },
      { a: 'packtisch', b: 'treppe', mid: [[X - 24.4, Z + 7.7], [62, Z + 7.6], [61.6, -135.2], [61.6, -142.2]] },
      { a: 'treppe', b: 'bahnsteig' },
      // zum Turm über den Eisstiel-Übergang, zum Mund östlich um alle Gleise herum
      // am westlichen Ende um die Kehre der Loren herum
      { a: 'hof', b: 'packtisch', mid: [[X - 13, Z + 12], [X - 24.2, Z + 12], [X - 24.6, Z + 9]] },
      { a: 'hof', b: 'turm', mid: [[X - 7.15, Z + 11.6], [X - 7.15, Z + 6.6]] }, { a: 'turm', b: 'trichter' },
      { a: 'hof', b: 'kaue', mid: [[X + 3, Z + 11.8]] },
      { a: 'kaue', b: 'mund', mid: [[X + 7, Z + 6.4]] },
      { a: 'mund', b: 'horchplatz' },
      { a: 'drahtfenster', b: 'steg' },
      // Anschlüsse an das Land dazwischen
      { a: 'treppe', b: 'steigtreppe' }, { a: 'drahtweg', b: 'drahtfenster' },
    ],
  },
  places: [
    ganz(place('salzstollen', 'Salzstollen', 'Dieser Stollen enthält keine Rosinen. Steigerin Salome hört Klopfen.', 'berg', [X - 8, Y + 4, Z + 2], 1, 40), [57.8, 108], [7.2, 22.9], [-157.7, -129.7]),
    ganz(place('drahtfenster', 'Drahtfenster', 'Der Berg ist hohl. Die Uhr darin geht richtig.', 'uhr', [F[0], F[1] + 4, F[2]], 2), [141.5, 159.3], [8.2, 18.5], [-180.4, -165.9]),
  ],
};
