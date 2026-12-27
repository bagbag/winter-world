import type { Block, Content, Deck } from '../../contract.ts';
import { place } from '../ort.ts';
import { CRANE, EDGE, GANGWAY, QUAY, RAFT, SHED, STAIR, STAIRS, onQuay, onRaft, stairHeight } from './masse.ts';

const FLOOR = EDGE[1];
/** Bau auf dem Kai oder Floß; `top` zählt ab dessen Boden. */
const block = ([x, , z]: readonly [number, number, number], w: number, d: number, top: number, solid = true): Block => ({ x, z, ry: 0, w, d, top, solid });
const flat = (x: number, z: number, w: number, d: number, y = FLOOR): Deck => ({ area: { x, z, ry: 0, w, d }, height: () => y });

export const plan: Content = {
  blocks: [
    block(CRANE, 3.1, 3.1, 7.2),
    block(SHED, 9.5, 5.6, 4.8),
    block([SHED[0] + 5.4, 0, SHED[2] - 0.7], 2.4, 3.1, 3.7),
    block([STAIR[0] + STAIRS.length / 2, 0, STAIR[2]], STAIRS.length, 1.5, 6.4, false),
    // Kisten und Fässer, Netz, Kisten am rechten Ende
    block(onQuay(-2.5, -5.2), 3, 2, 1.45),
    block(onQuay(15.2, -7.6), 3.4, 1.1, 1.95),
    block(onQuay(16.5, -2.2), 3.4, 1.5, 1.45),
    block(onRaft(-0.4, -1.7), 5.6, 3, 4.6),
    // Gästetische: nur der Tisch, zwischen den Hockern geht man hindurch
    block(onRaft(-4, 2), 1.2, 1.2, 3.4),
    block(onRaft(4.1, 2.2), 1.2, 1.2, 3.4),
  ],
  decks: [
    // Der erste Treffer gilt: Die Treppe steht über dem Kai und reicht bis an die Kante der Stadt.
    { area: { x: STAIR[0] + STAIRS.length / 2, z: STAIR[2] - 0.1, ry: 0, w: STAIRS.length, d: 1.65 }, height: (x) => FLOOR + stairHeight(x - STAIR[0]) },
    flat(GANGWAY[0], GANGWAY[2], 1.5, 1.4, FLOOR + 0.06),
    flat(EDGE[0], EDGE[2] - QUAY.depth / 2, QUAY.length, QUAY.depth),
    flat(RAFT[0], RAFT[2], 13, 8.9),
  ],
  walk: {
    nodes: {
      // Oberste Stufe, hier schließt die Stadt an
      treppe: [STAIR[0] + STAIRS.length - 0.2, STAIR[2]], fuss: [STAIR[0] - 0.6, STAIR[2]],
      kai: [-11.2, 80.6], kante: [2.9, 84.9], tor: [6, 82.3], stube: [SHED[0] + 5.1, 80.2], ende: [19.45, 82.6], theke: [RAFT[0] - 0.4, RAFT[2] + 1],
    },
    links: [
      { a: 'treppe', b: 'fuss' }, { a: 'fuss', b: 'kai', mid: [[-18.4, 78]] },
      { a: 'kai', b: 'kante', mid: [[-6.2, 80.4], [-4.5, 81.2], [-4.2, 83.9], [-0.5, 84.7]] },
      { a: 'kante', b: 'tor' }, { a: 'tor', b: 'stube', mid: [[11.1, 82.3]] },
      { a: 'tor', b: 'ende', mid: [[10, 82.3], [13.4, 82.2]] },
      { a: 'ende', b: 'theke', mid: [[19.45, 85.2], [21.3, 85.3], [21.3, 88], [22.5, 88.2], [23.45, 88.7], [23.7, 89.7], [24.6, 89.9]] },
    ],
  },
  places: [
    place('hafen', 'Hafen Unterkante', 'Früher hörte hier die Welt auf. Heute legt man an.', 'schiff', [0, FLOOR + 1.5, 82], 1, 30),
    place('luftblase', 'Imbiss Zur Luftblase', 'Fischbrötchen mit Blick auf nichts Bestimmtes.', 'stand', [RAFT[0], FLOOR + 2, RAFT[2]], 2, 13),
  ],
};
