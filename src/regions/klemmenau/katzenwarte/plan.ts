import type { Content } from '../../contract.ts';
import { haus, klotz, ort, punkt, rechteck } from '../lage.ts';
import { ABDRUCK, ABDRUCKMASS, BODEN, SOHLENFORM } from './haltungen.ts';
import { AUSGUCK, DORFPLATZ, FISCHKRAN, GABENTISCH, KATZENGLOCKE, SCHUTZRAUM, WARNTAFEL } from './lage.ts';
import { ganz } from '../../umriss.ts';

const [BX, BZ, BW, BT] = SOHLENFORM.ballen;

/** Stelle am Ausguck, `y` über seinem Fuß */
const oben = (lx: number, y: number, lz: number) => { const [x, z] = punkt(AUSGUCK, lx, lz); return { x, y, z }; };
export const plan: Content = {
  // Der Korken ist zugleich Klotz, weil der Turm darüber viel höher ist als ein Haus.
  houses: [haus('kork', 'Wachstube im Korken', AUSGUCK, 0, 4.4, 4.4), haus('schutzraum', 'Schutzraum', SCHUTZRAUM, 0, 7.6, 6.4)],
  blocks: [
    klotz(AUSGUCK, 0, 0, 4.4, 4.4, 17.6), klotz(WARNTAFEL, 0, 0, 3.6, 0.6, 6.8), klotz(FISCHKRAN, 0, -0.1, 3.2, 3.4, 7.1), klotz(FISCHKRAN, 7.6, -0.4, 6.2, 4.3, 2),
    klotz(GABENTISCH, 0, 0, 9.4, 3.2, 4),
  ],
  // Dorfplatz: Ballen und Zehen liegen tiefer als die Platine. Der erste Treffer gilt.
  decks: [
    ...[[BX, BZ, BW, BT] as const, ...SOHLENFORM.zehen.map(([x, z]) => [x, z, SOHLENFORM.zeh, SOHLENFORM.zeh] as const)]
      .map(([x, z, w, d]) => ({ area: rechteck(DORFPLATZ, x * ABDRUCKMASS, z * ABDRUCKMASS, 2 * w * ABDRUCKMASS, 2 * d * ABDRUCKMASS), height: () => ABDRUCK[1] - BODEN })),
    { area: rechteck(DORFPLATZ, 0, 0, 11, 11), height: () => 0.46 },
    // Dielen im Schutzraum
    { area: rechteck(SCHUTZRAUM, 0, 0, 7.3, 6.1), height: () => 0.08 },
  ],
  walk: {
    nodes: {
      turm: punkt(AUSGUCK, 0, 5), tafel: punkt(WARNTAFEL, 0, 2), platz: punkt(DORFPLATZ, 0, 6.9), pfote: punkt(DORFPLATZ, 0, 0), kran: [373.4, 13.6],
      schutzraum: punkt(SCHUTZRAUM, 0, 5.6), gaben: punkt(GABENTISCH, 0, 2.7),
    },
    links: [
      { a: 'warte', b: 'platz' }, { a: 'platz', b: 'pfote', mid: [[1.95, 6.2], [1.95, 4]].map(([x, z]) => punkt(DORFPLATZ, x!, z!)) }, { a: 'platz', b: 'turm', mid: [[361.4, 17]] }, { a: 'turm', b: 'tafel' }, { a: 'platz', b: 'kran', mid: [[366, 14.4]] },
      { a: 'warte', b: 'schutzraum', mid: [[357, 24.6]] }, { a: 'platz', b: 'schutzraum', mid: [[360, 27.4]] },
      { a: 'platz', b: 'gaben', mid: [[366.4, 29], [370.4, 39.4], [376.3, 39.4]] },
      { a: 'tür:kork', b: 'turm' }, { a: 'tür:schutzraum', b: 'schutzraum' },
    ],
  },
  // Glocke, Fahne, Korb und Mast
  things: [{
    kind: 'griff', id: KATZENGLOCKE, place: 'ort:katzenwarte', name: 'Die Katzenglocke', verb: 'Katzenalarm läuten', sign: 'glocke', brass: false, reach: 2,
    at: oben(2.95, 11.2, -1.5), also: [oben(-2.55, 11.5, 1.5), oben(-2.55, 13.5, 1.5), oben(2, 9.6, 2), oben(0, 6, 1.4), oben(0, 12.5, 0)],
  }],
  places: [
    ganz(ort('katzenwarte', 'Katzenwarte', 'Fernrohr, Fahne, eine Dose Fisch. Solange der Turm leuchtet, ist nichts passiert.', 'glocke', [AUSGUCK.x + 5, 19], 6, 1, 34), [346, 359], [0, 18], [11, 38]),
    ganz(ort('pfotenplatz', 'Dorfplatz im Pfotenabdruck', 'Bitte freihalten. Sie kommt gern vorbei.', 'glocke', [DORFPLATZ.x, DORFPLATZ.z], 1, 2, 18), [368, 378.7], [0, 3.5], [16, 28]),
  ],
};
