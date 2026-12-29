import type { Content } from '../../contract.ts';
import { block, ebene, place } from '../ort.ts';
import { BANK, BANK_H, D, DICK, FELD, FORMULAR, FORM_D, FORM_H, FORM_W, H, HANG, KISSEN, LAGE, MAST, NUMMERN, P, STUFE, TAFEL, TISCH, W } from './masse.ts';
import { ganz } from '../../umriss.ts';

const um = ([u, v]: readonly [number, number], w: number, d: number, top: number, solid = true) => block(LAGE, [u - w / 2, u + w / 2, v - d / 2, v + d / 2], top, solid);
const [hx, hz] = P(...FELD);
export const plan: Content = {
  blocks: [
    // Die Stube ist vorn offen, fest sind Rückwand und Seiten.
    um([0, 0], W, D, 6.9, false), um([0, (DICK - D) / 2], W, DICK, H), ...[-1, 1].map((s) => um([(s * (W - DICK)) / 2, 0], DICK, D, H)),
    um(TISCH, 1.7, 0.6, 0.9), um(KISSEN, 2, 1.5, 1.4), um(BANK, 1.4, 0.5, BANK_H, false), um(TAFEL, 1.2, 0.4, 1.5), um(NUMMERN, 0.4, 0.3, 1.4), um(MAST, 0.35, 0.35, 4.8),
    um(FORMULAR, FORM_W, FORM_D, FORM_H),
  ],
  decks: [ebene(LAGE, [-W / 2 + DICK, W / 2 - DICK, -D / 2 + DICK, D / 2], STUFE)],
  walk: { nodes: { hof: P(-1.5, 4.9) }, links: [{ a: 'hof', b: 'landstraße', mid: [P(-5.6, 4.1), P(-6.6, 1.5), P(-6.6, -4), [-214, -106]] }] },
  things: [{ kind: 'griff', id: 'ding:stempel', place: 'ort:stempelstelle', name: 'Großer Stempel', verb: 'Stempeln', sign: 'brief', at: { x: hx, y: LAGE.y + HANG + 0.6, z: hz }, reach: 1.5, brass: true }],
  places: [ganz(place('stempelstelle', 'Stempelstelle', 'Hier wird alles gestempelt, was nicht rechtzeitig weggeht.', 'brief', LAGE, 2.4, 1, 20), [-212.6, -202], [0.3, 7.3], [-94.5, -86])],
};
