import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { BERG, EIS, amBerg } from './masse.ts';
import { BÄUCHE, PINGUINE } from './schlange.ts';
import { ganz } from '../../umriss.ts';

const [x, y, z] = BERG.at;
const tippen = BÄUCHE.map(([u, hoch, v]) => { const [a, b] = amBerg(u, v); return { x: a, y: y + hoch, z: b }; });
export const plan: Content = {
  blocks: [{ x, z, ry: BERG.ry, w: EIS.lang, d: EIS.breit, base: y - 1, top: 3.4, solid: true }],
  things: [{ kind: 'griff', id: PINGUINE, place: 'ort:eis-am-stiel', name: 'Knopfpinguine', verb: 'Dem Letzten Mut machen', sign: 'knopf', at: tippen[0]!, also: tippen.slice(1), reach: 2.8, brass: false }],
  places: [ganz(place('eis-am-stiel', 'Eis am Stiel', 'Schwimmt seit Langem und schmilzt nicht. Das Sprungbrett hat geöffnet.', 'eis', [x, y + 1.5, z], 2, 24, 0.2), [-69, -53.7], [-7, -2.7], [200, 210])],
};
