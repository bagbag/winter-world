import type { Content } from '../../contract.ts';
import { block, ebene, place, schraege } from '../ort.ts';
import { BUCH, HALB, RAND, TREPPE, TREPPENLAUF, VORLESER, seite, stelle } from './masse.ts';

const { w, d } = HALB, { v, b, fuss } = TREPPE;
export const plan: Content = {
  blocks: [
    block(BUCH, [-25, w + 0.6, -d - 0.2, d + 0.6], 3.3, false), block(BUCH, [-w - 0.6, -25, -7.5, d + 0.6], 3.3, false),
    // Aufgeklappte Bilder, Lampenfuß und Schirm: Daran fährt die Kamera vorbei.
    block(BUCH, [8, 36, -9, -3], 9, false), block(BUCH, [-12, -7.5, -17, -14.6], 11, false), block({ ...BUCH, y: 13 }, [0, 7, -2, 5], 5, false),
  ],
  decks: [
    ebene(BUCH, [VORLESER.u - 1, VORLESER.u + 1, VORLESER.v - 0.65, VORLESER.v + 0.65], seite(VORLESER.u) + VORLESER.h),
    // Die Seiten selbst sind gewölbt, darum zählt die Stelle im Buch.
    { area: { x: BUCH.x, z: BUCH.z, ry: BUCH.ry, w: 2 * w, d: 2 * d }, height: (x, z) => seite((x - BUCH.x) * Math.cos(BUCH.ry) - (z - BUCH.z) * Math.sin(BUCH.ry)) },
    schraege(BUCH, [w, w + TREPPENLAUF, v - b / 2, v + b / 2], 'x', seite(w), fuss),
  ],
  walk: {
    nodes: { fuss: stelle(w + TREPPENLAUF + 0.7, v), seite: stelle(RAND, v) },
    links: [{ a: 'buchweg', b: 'fuss' }, { a: 'fuss', b: 'seite' }],
  },
  places: [place('aufklappbuch', 'Aufgeschlagenes Buch', 'Wer eine Zeile schafft, dem springt das Bild entgegen. Bitte Füße abtreten, aber nicht an den Seiten.', 'buch', BUCH, 4, 1, 40)],
};
