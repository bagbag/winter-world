import { clamp } from '../../../core/math.ts';
import type { Content } from '../../contract.ts';
import { OFEN, SIEDLUNG, TURM, blockAt, ort, rectAt, toLocal, toTable } from '../lage.ts';

const SCHMIEDE = { ...OFEN, x: toTable(OFEN, -21.5, 17)[0], z: toTable(OFEN, -21.5, 17)[1], ry: OFEN.ry + 0.5 };
/** Zwei Quadrate um ±22,5° gedreht: Keine Ecke zeigt zur Tür. */
const CROSS = [Math.PI / 8, -Math.PI / 8] as const;

/** Grundflächen zu den Bauwerken in index.ts. */
export const plan: Content = {
  blocks: [
    // Topf und Untersetzer
    ...CROSS.map((t) => blockAt(OFEN, 0, 0, 20.5, 20.5, 19.1, t)),
    ...CROSS.map((t) => blockAt(OFEN, 0, 0, 26, 26, 1.6, t, false)),
    // Blasebalg, Trichter, Aschelager, Werkzeugwand, Schmiede
    blockAt(OFEN, -19.2, -1.1, 5.4, 4, 4.5), blockAt(OFEN, 13.6, 21.8, 8, 8, 7.5), blockAt(OFEN, -9.5, 22.8, 6, 5.6, 2, 0.35), blockAt(OFEN, 21.5, 7.5, 7.6, 1, 4.5, -0.75),
    blockAt(SCHMIEDE, 0, 0, 9.6, 5.4, 5),
    // Thermometerturm
    blockAt(TURM, 0, 0, 7.6, 7.6, 1.6), blockAt(TURM, 0, 0, 7.7, 1.2, 28),
    // Siedlung: Dose und drei Kamine; unter den Rohren geht man hindurch
    blockAt(SIEDLUNG, 0, 0, 4.2, 4.2, 4.3), ...([[7.5, 6.5, 0.3], [-8, -7, -0.2], [9, -8, 2.6]] as const).map(([x, z, t]) => blockAt(SIEDLUNG, x, z, 2.7, 2.7, 7, t)),
  ],
  decks: [
    // Rampe durch die ausgebrochene Stelle, dahinter der warme Boden vor der Tür
    { area: rectAt(OFEN, 0, 16.95, 6.4, 3.7), height: (x, z) => OFEN.y + 0.5 - 0.48 * clamp((toLocal(OFEN, x, z)[1] - 15.1) / 3.7) },
    { area: rectAt(OFEN, 0, 13.9, 9, 2.42), height: () => OFEN.y + 0.5 },
  ],
  walk: {
    nodes: {
      feuer: toTable(OFEN, 0, 14), rampe: toTable(OFEN, -1.8, 20), asche: toTable(OFEN, -3.6, 25.6), schmiede: toTable(SCHMIEDE, 0.4, 5.2),
      bogen: [341, -144.6], verteiler: [347.6, -144.6], rohrbank: [353.4, -138.2], siedlung: [341, -152], turm: toTable(TURM, 0, 6.8),
    },
    links: [
      { a: 'feuer', b: 'rampe' }, { a: 'rampe', b: 'asche' }, { a: 'asche', b: 'ofenhof' }, { a: 'ofenhof', b: 'schmiede', mid: [[284, -151], [283.4, -159]] },
      { a: 'ofenhof', b: 'bogen', mid: [[318, -144.4]] }, { a: 'bogen', b: 'verteiler' }, { a: 'verteiler', b: 'rohrbank', mid: [[349, -139.4], [349.6, -135], [353.4, -134.4]] },
      { a: 'bogen', b: 'siedlung' }, { a: 'siedlung', b: 'turm', mid: [[336, -160], [338, -186]] },
    ],
  },
  places: [
    ort('ofen', 'Der Große Ofen', 'Ein Teelicht, so groß wie ein Haus. Wie lange es noch brennt, fragt niemand laut.', 'flamme', toTable(OFEN, 0, 0), 9, 1, 44),
    ort('thermometerturm', 'Thermometerturm', 'Zeigt, wie kalt es ist. Alle schauen hin, niemand ändert etwas.', 'wetter', [TURM.x, TURM.z], 15, 2, 42),
    ort('schmiede', 'Schmiede in der Büchse', 'Haken, Ösen, Bügel. Seit null Tagen ohne verbogenen Nagel.', 'knopf', [SCHMIEDE.x, SCHMIEDE.z], 2.5, 2, 16),
    ort('werkssiedlung', 'Werkssiedlung', 'Geheizt wird mit Trinkhalmen. Eine Socke sucht noch ihren Partner.', 'haus', [SIEDLUNG.x, SIEDLUNG.z], 2, 2, 26),
  ],
};
