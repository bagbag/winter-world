import type { Content } from '../../contract.ts';
import { block, place, punkt } from '../ort.ts';
import { ANKER, PUNKT, STALL, STALLENDE, WEIDE, ZAUN } from './masse.ts';
import { ganz } from '../../umriss.ts';

const { x0, z, tief, h } = STALL, r = PUNKT.r;
export const plan: Content = {
  blocks: [block(WEIDE, [x0 - 0.3, STALLENDE + 0.3, z - tief / 2 - 0.3, z + tief / 2 + 0.3], h + 1), block(WEIDE, [PUNKT.x - r, PUNKT.x + r, PUNKT.z - r, PUNKT.z + r], PUNKT.h)],
  walk: { nodes: { gatter: punkt(WEIDE, ZAUN.x0 - 1.4, 3.4) }, links: [{ a: 'gatter', b: 'weidenweg' }] },
  things: [{
    kind: 'griff', id: 'ding:buchstaben', place: 'ort:buchstabenweide', name: 'Herde aus Buchstaben', verb: 'Buchstaben anstupsen', sign: 'buch', brass: false, reach: 2.1,
    // Das M steht am weitesten vorn in der Mitte.
    at: ANKER.find((a) => a.tier === 'M')!.at, also: ANKER.map((a) => a.at),
  }],
  places: [ganz(place('buchstabenweide', 'Buchstabenweide', 'Auslauf für große und kleine Buchstaben. Fundstücke bitte alphabetisch abgeben.', 'buch', WEIDE, 1.5, 1, 26), [-206, -183.4], [0, 5], [-171.5, -148.8])],
};
