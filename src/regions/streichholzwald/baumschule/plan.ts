import type { Block, Content } from '../../contract.ts';
import { ort } from '../ort.ts';
import { BANK, BANK_H, DACH, GLOCKE, GLOCKE_H, KLASSE, LAGE, P, PULT, RIESE, TAFEL } from './masse.ts';
import { ganz } from '../../umriss.ts';

const am = (u: number, v: number, w: number, d: number, top: number, solid = true): Block => { const [x, z] = P(u, v); return { x, z, ry: 0, w, d, top, solid }; };
const [gx, gz] = P(GLOCKE[0], GLOCKE[1] + 0.35);
export const plan: Content = {
  blocks: [
    am(0, (DACH.v0 + DACH.v1) / 2, DACH.w, DACH.v1 - DACH.v0, DACH.y0, false), am(0, TAFEL.v, TAFEL.w + 0.5, 0.4, 3.7), ...[-3.1, 3.1].map((u) => am(u, DACH.v1 - 0.15, 0.3, 0.3, 3.7)),
    am(...PULT, 1.3, 0.6, 0.8), am(...BANK, 1.5, 0.45, BANK_H, false), am(...GLOCKE, 0.3, 0.3, 3),
    ...KLASSE.map((b) => am(b.u, b.v, 0.6, 0.6, 1.9)), am(RIESE.u, RIESE.v, 1, 1, 6.2),
  ],
  walk: { nodes: { hof: P(1.3, 4.7) }, links: [{ a: 'hof', b: 'schulweg' }] },
  things: [{ kind: 'griff', id: 'ding:schulglocke', place: 'ort:baumschule', name: 'Schulglocke', verb: 'Läuten', sign: 'glocke', at: { x: gx, y: LAGE.y + GLOCKE_H - 0.5, z: gz }, reach: 1.3, brass: true }],
  places: [ganz(ort('baumschule', 'Baumschule', 'Hier lernen kleine Bäume das Stillstehen. Die meisten können es schon.', 'tanne', [LAGE.x, LAGE.y + 1.5, LAGE.z], 1, 20), [-160.4, -150.6], [0.6, 9.3], [-17, -7.3])],
};
