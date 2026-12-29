import type { Block, Content, Deck, HousePlan } from '../../contract.ts';
import { place } from '../ort.ts';
import { WUERFEL } from './wuerfel.ts';
import { BREAK_BOARD, CRANE, EDGE, GANGWAY, GANGWAY_WIDTH, NUT_HOUSE, PLANK, PODIUM, QUAY, RAFT, SHED, STAIR, STAIRS, STEP, TABLES, TIN, WAITING, WURF, onQuay, stairHeight } from './masse.ts';
import { ganz } from '../../umriss.ts';

const FLOOR = EDGE[1];
/** Bau auf dem Kai oder Floß */
const block = ([x, , z]: readonly [number, number, number], w: number, d: number, top: number, solid = true): Block => ({ x, z, ry: 0, w, d, top, solid, base: FLOOR });
const flat = (x: number, z: number, w: number, d: number, y = FLOOR): Deck => ({ area: { x, z, ry: 0, w, d }, height: () => y });
/** Selbst gebaut. Der Kasten sitzt so, dass die Haustür auf die gezeichnete fällt; wie viel Platz der Bau braucht, steht in `blocks`. */
const home = (key: string, name: string, x: number, z: number, w: number, d: number, ry = 0): HousePlan => ({ key, name, x, z, ry, w, d, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' });

export const plan: Content = {
  houses: [
    home('schreibstube', 'Schreibstube Poller', SHED[0] + 4.95, SHED[2] - 0.7, 1.4, 3),
    home('schuppen', 'Kojen im Kaischuppen', SHED[0], SHED[2], 8.4, 4.8),
    home('nuss', 'Zur halben Nuss', NUT_HOUSE[0], NUT_HOUSE[2], 4.3, 2.6),
    home('luftblase', 'Imbiss Zur Luftblase', TIN[0] - 1.2, TIN[2], 3, 2.7, Math.PI),
  ],
  blocks: [
    block(CRANE, 3.1, 3.1, 7.2),
    block(SHED, 8.6, 5, 4.8),
    block([SHED[0] + 5.4, 0, SHED[2] - 0.7], 2.4, 3.1, 3.7),
    block([STAIR[0] + STAIRS.length / 2, 0, STAIR[2]], STAIRS.length, 1.5, 6.4, false),
    // Kisten und Fässer, Netz, Kisten am rechten Ende
    block(onQuay(-2.4, -5), 2.6, 2.4, 1.45),
    block(onQuay(15.2, -7.6), 3.4, 1.1, 1.95),
    block(onQuay(16.5, -2.2), 3.4, 1.5, 1.45),
    block(TIN, 5.4, 3, 4.6),
    // Gästetische: nur der Tisch, zwischen den Hockern geht man hindurch
    block(TABLES.left.at, 1.2, 1.2, 3.4),
    block(TABLES.right.at, 1.2, 1.2, 3.4),
    block(NUT_HOUSE, 4.6, 2.7, 3.2),
    block(WAITING, 2.2, 0.5, 1, false),
    block(BREAK_BOARD, 2.7, 0.44, 0.5, false),
  ],
  decks: [
    // Der erste Treffer gilt: Die Treppe steht über dem Kai und reicht bis an die Kante der Stadt.
    { area: { x: STAIR[0] + STAIRS.length / 2, z: STAIR[2] - 0.1, ry: 0, w: STAIRS.length, d: 1.65 }, height: (x) => FLOOR + stairHeight(x - STAIR[0]) },
    // Hinter der Theke auf dem Podest, davor auf der Trittstufe
    flat(TIN[0], TIN[2] + PODIUM.z, PODIUM.w, PODIUM.d, FLOOR + PODIUM.top),
    flat(TIN[0], TIN[2] + STEP.z, STEP.w, STEP.d, FLOOR + STEP.top),
    flat(GANGWAY[0], GANGWAY[2], 1.5, GANGWAY_WIDTH, FLOOR + 0.06),
    flat(EDGE[0], EDGE[2] - QUAY.depth / 2, QUAY.length, QUAY.depth),
    flat(RAFT[0], RAFT[2], 13, 8.9),
  ],
  walk: {
    nodes: {
      // Oberste Stufe, hier schließt die Stadt an
      treppe: [STAIR[0] + STAIRS.length - 0.2, STAIR[2]], fuss: [STAIR[0] - 0.6, STAIR[2]],
      kai: [-11.2, 80.6], kante: [2.9, 84.9], tor: [6, 82.3], stube: [SHED[0] + 4.95, 80.2], ende: [19.45, 82.3], theke: [TIN[0], RAFT[2] + 1],
      // Podest auf halber Treppe, hinter der Wartebank, an der Kranleiter, vor der Planke, vorn auf dem Floß
      podest: [STAIR[0] + STAIRS.foot + STAIRS.landing / 2, STAIR[2]], warte: [-16.4, 80.8], leiter: [-6.4, 80.2], planke: [PLANK.x, 85], floss: [21.3, 85.1],
    },
    links: [
      { a: 'treppe', b: 'podest' }, { a: 'podest', b: 'fuss' },
      { a: 'fuss', b: 'warte', mid: [[-18.4, 78]] }, { a: 'warte', b: 'kai', mid: [[-14.8, 78.7], [-12.2, 78.8]] },
      { a: 'kai', b: 'leiter' }, { a: 'leiter', b: 'kante', mid: [[-4.4, 81.2], [-4.35, 83.9], [-1.6, 83.85], [0.2, 84.75]] }, { a: 'leiter', b: 'tür:nuss', mid: [[-4.7, 79.1], [-1.9, 78.75]] },
      { a: 'kante', b: 'tor' }, { a: 'tor', b: 'tür:schuppen' }, { a: 'tor', b: 'stube', mid: [[10.9, 82.3]] }, { a: 'stube', b: 'tür:schreibstube' },
      { a: 'tor', b: 'planke', mid: [[8.4, 83.4]] },
      { a: 'tor', b: 'ende', mid: [[10, 82.3], [13.4, 82.2]] },
      { a: 'ende', b: 'floss', mid: [[19.6, 85]] },
      { a: 'floss', b: 'theke', mid: [[21.3, 87.6], [22.5, 88], [23.2, 88.65], [23.9, 89.6], [24.7, 90]] },
      { a: 'floss', b: 'tür:luftblase', mid: [[22.2, 84.75], [24.6, 84.75]] },
    ],
  },
  // Der Würfel dreht sich mit dem Kran, also gilt der ganze Kran: acht Stellen rundum, weit genug draußen, dass er sie nicht selbst verdeckt, eine über ihm für Führerhaus und Ausleger.
  // Die letzte liegt, wo der Würfel landet.
  things: [{
    kind: 'griff', id: WUERFEL, place: 'ort:hafen', name: 'Würfel am Kran', verb: 'Würfeln', sign: 'kurbel', reach: 2.8, brass: false,
    at: { x: CRANE[0] + 2.8, y: CRANE[1] + 4.2, z: CRANE[2] + 0.9 },
    also: [
      ...[[2.6, -1.5], [0, -2.9], [-2.6, -1.5], [-2.9, 0.5], [-2, 2], [0, 2.3], [2, 2]].map(([x, z]) => ({ x: CRANE[0] + x!, y: CRANE[1] + 4.2, z: CRANE[2] + z! })),
      { x: CRANE[0], y: CRANE[1] + 7.4, z: CRANE[2] }, { x: WURF[0], y: WURF[1] + 0.9, z: WURF[2] },
    ],
  }],
  places: [
    ganz(place('hafen', 'Hafen Unterkante', 'Früher hörte hier die Welt auf. Heute legt man an.', 'schiff', [0, FLOOR + 1.5, 82], 1, 30), [-20, 20], [-7.2, 4], [75, 86]),
    ganz(place('luftblase', 'Imbiss Zur Luftblase', 'Fischbrötchen mit Blick auf nichts Bestimmtes.', 'stand', [RAFT[0], FLOOR + 2, RAFT[2]], 2, 13), [17, 36], [-7.2, 0], [84, 93]),
  ],
};
