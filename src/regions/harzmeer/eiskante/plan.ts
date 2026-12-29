import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { BERG, EIS, amBerg } from './masse.ts';
import { PINGUINE } from './schlange.ts';

const [x, y, z] = BERG.at;
/** Die Schlange von vorn und von hinten, dazu das Brett */
const tippen = ([[2, 1.6], [-3.5, 1.6], [2, -1.6], [-3.5, -1.6], [9.5, 0.6]] as const).map(([u, v]) => { const [a, b] = amBerg(u, v); return { x: a, y: y + 1.6 + u * 0.2, z: b }; });
export const plan: Content = {
  blocks: [{ x, z, ry: BERG.ry, w: EIS.lang, d: EIS.breit, base: y - 1, top: 3.4, solid: true }],
  things: [{ kind: 'griff', id: PINGUINE, place: 'ort:eis-am-stiel', name: 'Knopfpinguine', verb: 'Dem Letzten Mut machen', sign: 'knopf', at: tippen[0]!, also: tippen.slice(1), reach: 3.4, brass: false }],
  places: [place('eis-am-stiel', 'Eis am Stiel', 'Schwimmt seit Langem und schmilzt nicht. Das Sprungbrett hat geöffnet.', 'eis', [x, y + 1.5, z], 2, 24, 0.2)],
};
