import type { Content } from '../../contract.ts';
import { deck, place } from '../ort.ts';
import { BECHER, BODEN, DECKEL, LAGE, MAST, P, TAFEL } from './masse.ts';
import { ganz } from '../../umriss.ts';

const block = (u: number, v: number, w: number, d: number, top: number) => { const [x, z] = P(u, v); return { x, z, ry: LAGE[3], w, d, top, solid: true }; };
export const plan: Content = {
  houses: [{ key: 'kanne', name: 'Rasthaus Zum zweiten Aufguss', x: LAGE[0], z: LAGE[2], ry: LAGE[3], w: 4.6, d: 5, floors: 1, style: 'putz', hue: 0, roof: 0, gable: false, role: 'wohn', shell: 'eigen' }],
  blocks: [block(0, 0, 5.6, 5.6, DECKEL), block(BECHER.u, -0.5, 4.9, 4.2, 4.9), block(MAST[0], MAST[1], 0.4, 0.4, 3.4), block(TAFEL[0], TAFEL[1], 1.4, 0.4, 1.6), block(-4.15, -0.5, 1, 2.3, 1.1)],
  decks: [deck(LAGE, -2, 2, -2.3, 2.6, () => BODEN)],
  walk: {
    nodes: { hof: P(0, 4.2), salz: P(6.2, 4.2), osten: P(10.6, 4.4), haltweg: [-21.6, -111] },
    links: [
      { a: 'hof', b: 'salz' }, { a: 'salz', b: 'osten' }, { a: 'hof', b: 'tür:kanne' }, { a: 'hof', b: 'haltweg', mid: [P(-4.4, 3.9), P(-7, 5.6)] },
      // Unter der Klecksrutsche vorbei, zwischen ihr und der Straße
      { a: 'osten', b: 'dorfplatz', mid: [[6, -113.6], [15, -114.6], [24, -116.8], [31, -122]] },
    ],
  },
  things: [{ kind: 'griff', id: 'ding:thermosdeckel', place: 'ort:raeumhof', name: 'Deckel der Kanne', verb: 'Deckel drücken', sign: 'knopf', at: { x: LAGE[0], y: LAGE[1] + DECKEL + 0.6, z: LAGE[2] }, reach: 1.7, brass: true }],
  places: [ganz(place('raeumhof', 'Rasthaus Zum zweiten Aufguss', 'Hier wohnt der Schneepflug. Die Suppe bleibt warm, bis jemand kommt.', 'schild', LAGE.slice(0, 3) as [number, number, number], 1, 24), [-16.6, -7], [1.7, 21.1], [-122.8, -113.6])],
};
