import type { Content } from '../../contract.ts';
import { block, place, punkt } from '../ort.ts';
import { PUNKT, STALL, STALLENDE, WEIDE, ZAUN } from './masse.ts';

const { x0, z, tief, h } = STALL, r = PUNKT.r;
export const plan: Content = {
  blocks: [block(WEIDE, [x0 - 0.3, STALLENDE + 0.3, z - tief / 2 - 0.3, z + tief / 2 + 0.3], h + 1), block(WEIDE, [PUNKT.x - r, PUNKT.x + r, PUNKT.z - r, PUNKT.z + r], PUNKT.h)],
  walk: { nodes: { gatter: punkt(WEIDE, ZAUN.x0 - 1.4, 3.4) }, links: [{ a: 'gatter', b: 'weidenweg' }] },
  places: [place('buchstabenweide', 'Buchstabenweide', 'Auslauf für große und kleine Buchstaben. Fundstücke bitte alphabetisch abgeben.', 'buch', WEIDE, 1.5, 1, 26)],
};
