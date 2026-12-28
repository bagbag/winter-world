import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { BAEUME, BANK, BAUMWEG, GUMMI, STEIG, TEICH, ZIRKEL, steigFloor } from './lage.ts';

const { x0, x1, z0, z1 } = STEIG;
/** Das Land zwischen Rathaus und Bauplätzen: noch Plan, aber einer, an dem gearbeitet wird. */
export const plan: Content = {
  places: [
    place('grosser-zirkel', 'Der große Zirkel', 'Tags zieht er einen Kreis, abends radiert er ihn wieder aus. Er war nicht rund.', 'zwinge', [ZIRKEL.x, 6, ZIRKEL.z], 1),
    // Diese Kennung fährt der Ring an.
    place('vorläufig', 'Halt Vorläufig', 'Der halbe Bahnsteig steht. Aussteigen bitte hinten.', 'bahnhof', [(x0 + x1) / 2, 0.5, (z0 + z1) / 2], 2),
    place('teich', 'Teich', 'Hier stand einmal eine Tasse. Seitdem ist es ein Teich.', 'schild', [TEICH.x, 0.5, TEICH.z], 3),
  ],
  blocks: [
    { ...GUMMI, top: GUMMI.h, solid: true },
    { x: BANK.x, z: BANK.z, ry: 0, w: BANK.w, d: BANK.d, top: STEIG.y + BANK.h, solid: true },
    ...BAEUME.filter(([, , k]) => k > 1).map(([x, z, k]) => ({ x, z, ry: 0, w: 1.9, d: k > 4 ? 1.9 : 0.5, top: 3.4, solid: true })),
  ],
  decks: [{ area: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: 0, w: x1 - x0, d: z1 - z0 }, height: steigFloor }],
  walk: {
    nodes: { halt: [271.2, 153.3], steigkopf: [261, 153.3], bank: [BANK.x, 153.3], festtor: BAUMWEG[0]!, zirkel: BAUMWEG.at(-1)! },
    links: [
      { a: 'nordtor', b: 'steigkopf', mid: [[250.4, 156.4], [256, 156.4], [257.4, 153.4]] }, { a: 'steigkopf', b: 'bank' }, { a: 'bank', b: 'halt' },
      { a: 'festtor', b: 'zirkel', mid: BAUMWEG.slice(1, -1) },
    ],
  },
};
