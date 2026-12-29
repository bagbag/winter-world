import type { Content } from '../../contract.ts';
import { NASE, WOLLE } from '../land/lage.ts';
import { place, von, wohnung } from '../ort.ts';
import { MITTE, TAGSÜBER } from './masse.ts';
import { ganz } from '../../umriss.ts';

const WAGEN = [-238.5, 173.5, -0.3] as const, amWagen = von(...WAGEN);
/** Drei Stufen vom Wagen auf die Wiese, 0,4 tief */
const stufen = (x: number, z: number): number => { const lx = (x - WAGEN[0]) * Math.cos(WAGEN[2]) - (z - WAGEN[1]) * Math.sin(WAGEN[2]); return 1.41 - 0.3 * Math.min(2, Math.max(0, Math.floor((lx - 2.68) / 0.4))); };

/** Bommelhöhe über der Weide. Dort stehen sie bei Tag wie bei Nacht. */
const schafe = TAGSÜBER.map((p) => ({ x: MITTE[0] + p.at[0], y: 1.1, z: MITTE[1] + p.at[1] }));
/** Grundflächen zu den Bauwerken in index.ts. Unter der Mütze gehen die Schafe ein und aus. */
export const plan: Content = {
  blocks: [
    { x: -269, z: 165.7, ry: 0.25, w: 9, d: 8.7, top: 5.6, solid: false },
    { x: -253.6, z: 165.5, ry: -0.2, w: 6.2, d: 1.8, top: 2.2, solid: true },
    { x: -238.9, z: 173.4, ry: -0.3, w: 8.6, d: 3.2, top: 4.7, solid: true },
    { x: -247.2, z: 186.4, ry: -0.12, w: 6.6, d: 0.6, top: 3.8, solid: true },
    { x: -253.1, z: 187.6, ry: 0.1, w: 3, d: 0.6, top: 2.1, solid: true },
    { x: -264.6, z: 186.8, ry: 1, w: 1.8, d: 3.6, top: 1.5, solid: true },
    { x: -285, z: 172.6, ry: 1.32, w: 5.9, d: 6.6, top: 4, solid: true },
    { x: -271.5, z: 184.6, ry: 0.4, w: 1.6, d: 1, top: 0.5, solid: true },
  ],
  // Die Tür liegt an der Stirnseite, das Haus steht deshalb quer zum Wagen.
  houses: [wohnung('schäferwagen', 'Zwirns Wagen', [WAGEN[0], WAGEN[1], WAGEN[2] + Math.PI / 2], [0, 2.95], 2.7, 5.2)],
  decks: [{ area: { x: amWagen(3.28, 0)[0], z: amWagen(3.28, 0)[1], ry: WAGEN[2], w: 1.24, d: 1.4 }, height: stufen }],
  walk: {
    nodes: { tor: [-258, 184.7], zaun: [-262.6, 184.2], zählen: [-255.4, 188.7], mützen: [-247.4, 188.9], wagen: [-240, 177.2], kämmplatz: [-287, 177.4] },
    links: [
      { a: 'weidetor', b: 'tor', mid: [[-243, 183.6], [-250, 184.4]] }, { a: 'weidetor', b: 'wagen', mid: [[-235, 180]] }, { a: 'tor', b: 'zaun' },
      { a: 'tür:schäferwagen', b: 'wagen', mid: [amWagen(4.5, 0), amWagen(4.5, 2.4)] }, { a: 'tür:schäferwagen', b: 'weideweg', mid: [amWagen(4.5, 0)] }, { a: 'wagen', b: 'tor', mid: [[-239.7, 181], [-243.4, 183.2], [-250, 184.4]] },
      { a: 'tor', b: 'zählen', mid: [[-257, 187.4]] }, { a: 'zählen', b: 'mützen' },
      { a: 'zaun', b: 'kämmplatz', mid: [[-267.6, 184], [-269.4, 186.6], [-274, 186.4], [-280.6, 181], [-283.6, 177.8]] },
    ],
  },
  places: [
    ganz(place('schafweide', 'Zwirns Schafweide', 'Vierzehn Bommeln, sagt Zwirn. Weiter als neun kommt er beim Zählen selten.', 'garn', [-262, 1.5, 171], 1), [-270, -245], [0.5, 7], [163, 186]),
    ganz(place('schaeferwagen', 'Zwirns Wagen', 'Das Abendessen steht noch da. Es ist von gestern.', 'haus', [-238.5, 2.5, 173.5], 2), [-243, -234.5], [0.4, 5.8], [170.6, 176]),
  ],
  things: [{ kind: 'griff', id: 'ding:ausreißer', place: 'ort:schafweide', name: 'Krümels Ausguck', verb: 'Krümel heimrufen', sign: 'garn', at: { x: -252.4, y: 3.1, z: 187.53 }, reach: 1.6, brass: false }, { kind: 'griff', id: 'ding:schafherde', place: 'ort:schafweide', name: 'Zwirns Schafe', verb: 'Ein Schaf anstupsen', sign: 'garn', at: schafe[0]!, also: schafe.slice(1), reach: 1, brass: false }, { kind: 'griff', id: 'ding:hoher-huegel', place: 'ort:hoher-huegel', name: 'Der hohe Hügel', verb: 'Den Hügel kitzeln', sign: 'garn', at: NASE, also: WOLLE, reach: 4, brass: false }],
};
