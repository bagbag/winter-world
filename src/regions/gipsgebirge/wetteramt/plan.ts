import type { Content } from '../../contract.ts';
import { at, deck, place } from '../ort.ts';
import { DECK, LAGE, R } from './masse.ts';
import { ganz } from '../../umriss.ts';

const GRAD = 180 / Math.PI;
/** Treppe rechts herum: 25 Stufen von 12 bis 84 Grad auf dem Radius 8,92 */
const T0 = 12, T1 = 84;
const step = (u: number, v: number): number => {
  const r = Math.hypot(u, v), a = Math.atan2(u, v) * GRAD;
  if (r < R) return DECK;
  return r < 9.7 && a > T0 - 2 && a < T1 + 8 ? 0.12 + 5.63 * Math.min(1, Math.max(0, Math.round(((a - T0) / (T1 - T0)) * 24) / 24)) : 0;
};
const round = (a: number): readonly [number, number] => at(LAGE, Math.sin(a / GRAD) * 8.92, Math.cos(a / GRAD) * 8.92);
const cork = (a: number) => { const [x, z] = at(LAGE, Math.sin(a / GRAD) * 5.9, Math.cos(a / GRAD) * 5.9); return { x, z, ry: 0, w: 2.4, d: 2.4, top: 2.8, solid: true }; };

export const plan: Content = {
  // Die Schreibstube ist rund, ihre Tür liegt vorn auf dem Laufbrett.
  houses: [{ key: 'stube', name: 'Schreibstube des Wetteramts', x: at(LAGE, 2.7, 0)[0], z: at(LAGE, 0, -2.3)[1], ry: 0.06, w: 5, d: 5, floors: 1, style: 'putz', hue: 0, roof: 0, gable: false, role: 'wohn', shell: 'eigen' }],
  blocks: [cork(-38), cork(40), cork(180), { x: LAGE[0], z: LAGE[2], ry: 0, w: 12, d: 12, top: 1.5, solid: true }],
  decks: [deck(LAGE, -16, 0.2 - R, -0.6, 0.6, () => DECK - 0.12), deck(LAGE, -9.7, 9.7, -9.7, 9.7, step)],
  walk: {
    nodes: { tor: at(LAGE, 7.4, 0.8), tafel: at(LAGE, -3.7, 1.5), steg: at(LAGE, 2.6, 1.5), aussicht: at(LAGE, 2.6, 5.4), ballon: at(LAGE, -9, 0) },
    links: [
      { a: 'treppenfuß', b: 'tor', mid: [round(12), round(30), round(48), round(66), round(84)] },
      { a: 'tor', b: 'steg', mid: [at(LAGE, 6, 1.5)] }, { a: 'steg', b: 'tafel' }, { a: 'steg', b: 'aussicht' }, { a: 'steg', b: 'tür:stube' }, { a: 'tafel', b: 'ballon', mid: [at(LAGE, -7.3, 1.5), at(LAGE, -7.3, 0)] },
    ],
  },
  things: [{
    kind: 'griff', id: 'ding:wetterhäuschen', place: 'ort:wetteramt', name: 'Wetterhäuschen', verb: 'Ans Häuschen tippen', sign: 'wetter', brass: false, reach: 1.7,
    at: { x: LAGE[0] - 4.9, y: LAGE[1] + DECK + 1.2, z: LAGE[2] + 5 },
  }],
  places: [ganz(place('wetteramt', 'Wetteramt', 'Sehr genau und fast immer daneben.', 'wetter', [LAGE[0], LAGE[1] + DECK, LAGE[2]], 1, 30), [3.8, 29.6], [44.4, 56.8], [-213.2, -195.6])],
};
