import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { HUT, TOWER } from './masse.ts';

const [x, y, z] = TOWER;
export const plan: Content = {
  blocks: [
    { x, z, ry: 0, w: 8.9, d: 8.9, top: 19.5, solid: true },
    { x: HUT.at[0], z: HUT.at[2] + 0.25, ry: HUT.ry, w: 3.8, d: 5.6, top: 4, solid: true },
  ],
  walk: {
    nodes: { tuer: [x, z + 5.6], stube: [x - 6.5, z + 4.1], korb: [x + 5.6, z + 0.4], strand: [x + 1, z + 10] },
    links: [{ a: 'tuer', b: 'stube', mid: [[x - 3, z + 5.4]] }, { a: 'tuer', b: 'korb', mid: [[x + 4.9, z + 4.9]] }, { a: 'tuer', b: 'strand' }],
  },
  places: [place('leuchtturm', 'Leuchtturm Docht', 'War vermutlich schon länger da.', 'leuchtturm', [x, y + 9, z], 1, 32, -0.3)],
};
