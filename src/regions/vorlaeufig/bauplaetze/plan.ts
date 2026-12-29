import type { Content, NodeName, Walk } from '../../contract.ts';
import type { XZ } from '../../../core/path.ts';
import { place } from '../ort.ts';
import { ACHSE, HAEUSER, LEIM, MITTE, TISCH, WAGEN, WAGENTUER } from './lage.ts';
import { HX, MASSE, auf } from './masse.ts';
import { ganz } from '../../umriss.ts';

/** Gehwege beiderseits der Allee und die Zebrastreifen, x wie in allee.ts */
const SOUTH = ACHSE + 5, NORTH = ACHSE - 5, ZEBRA = [MITTE - 15.4, MITTE + 20.4] as const;
/** Vor der Pforte: Das Haus steht links auf dem Grundstück. */
const doors: Record<NodeName, XZ> = Object.fromEntries(HAEUSER.map((h, i) => [`platz-${i + 1}`, auf(h, HX, 6.6)]));
/** Der Weg hinter den Gärten, je Haus vor der offenen Wand */
const BACK = 193, backs: Record<NodeName, XZ> = Object.fromEntries(HAEUSER.flatMap((h, i) => (MASSE[i]!.offen === 'hinten' ? [[`hinten-${i + 1}`, [auf(h, HX, 0)[0], BACK]]] : [])));
const wagen = (x: number, z: number): XZ => auf(WAGEN, x, z);
const [wx, wz] = wagen(WAGENTUER, 0);
const nodes: Record<NodeName, XZ> = {
  ...doors, ...backs,
  'allee-west': [247, SOUTH], 'allee-mitte': [MITTE, SOUTH], 'allee-ost': [337, SOUTH],
  'zebra-west': [ZEBRA[0], SOUTH], 'zebra-ost': [ZEBRA[1], SOUTH], 'nord-west': [ZEBRA[0], NORTH], 'nord-ost': [ZEBRA[1], NORTH],
  tisch: [302.6, 166.2], hof: [240.5, 187.2], leim: [241.8, 196.6], stuhl: [339.9, ACHSE], draht: [358.4, 170],
};
/** Verbindet die Punkte einer Straßenseite der Reihe nach. */
const along = (names: readonly NodeName[]): Walk['links'] => {
  const row = names.toSorted((a, b) => nodes[a]![0] - nodes[b]![0]);
  return row.slice(1).map((b, i) => ({ a: row[i]!, b }));
};

/**
 * Die acht Häuser stehen weder unter `houses` noch in `blocks`: Beide Listen liegen beim Laden fest, die Häuser kommen und gehen.
 * Schatten, Kartenort und Haustür stünden sonst schon auf dem leeren Platz, und wer dort wohnte, käme nach dem Wind in ein Haus, das fort ist.
 * Darum schlafen alle im Bauwagen.
 */
export const plan: Content = {
  // Umriss nur um die Haustür, weil der Kern sie mittig setzt. Schatten und Kamera nehmen den ganzen Wagen aus `blocks`.
  houses: [{ key: 'bauwagen', name: 'Bauwagen', shell: 'eigen', role: 'wohn', x: wx, z: wz, ry: WAGEN.ry, w: 3, d: 3, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true }],
  decks: [
    // Zwei Stufen aus Würfelzucker
    { area: { x: wagen(1.7, 1.9)[0], z: wagen(1.7, 1.9)[1], ry: WAGEN.ry, w: 1.4, d: 0.7 }, height: () => 0.63 },
    { area: { x: wagen(1.55, 2.6)[0], z: wagen(1.55, 2.6)[1], ry: WAGEN.ry, w: 1, d: 0.72 }, height: () => 0.32 },
  ],
  blocks: [
    { ...WAGEN, w: 7.3, d: 3.4, top: 5.4, solid: true }, // Bauwagen
    { ...TISCH, w: 4.2, d: 2.4, top: 1.6, solid: true }, // Zeichentisch
    { ...LEIM, w: 3, d: 3, top: 2.6, solid: true }, // Leimtopf
    { x: 238, z: ACHSE + 18.6, ry: 0, w: 12, d: 3.6, top: 2.4, solid: true }, // Lieferplatz
    { x: 226.5, z: ACHSE + 16, ry: 0.5, w: 8.6, d: 1.6, top: 5.6, solid: true }, // Rahmen mit Kleinteilen
    { x: 346, z: ACHSE - 0.4, ry: 0.35, w: 1.7, d: 1.7, top: 3.2, solid: true }, // Stuhl
    { x: 369.5, z: ACHSE - 2, ry: -Math.PI / 2, w: 24, d: 10.4, top: 5, solid: true }, // Drahtgeflecht
  ],
  walk: {
    nodes,
    links: [
      ...along(['allee-west', 'allee-mitte', 'allee-ost', 'zebra-west', 'zebra-ost', 'platz-1', 'platz-2', 'platz-3', 'platz-4', 'platz-5', 'platz-6']),
      ...along(['nord-west', 'nord-ost', 'tisch', 'platz-7', 'platz-8']),
      { a: 'zebra-west', b: 'nord-west' }, { a: 'zebra-ost', b: 'nord-ost' },
      { a: 'nordtor', b: 'allee-west', mid: [[249, 161], [246.6, 170]] }, { a: 'westtor', b: 'allee-west' }, { a: 'suedtor', b: 'allee-west', mid: [[245, 189], [245, 177.4]] }, { a: 'osttor', b: 'allee-ost' },
      { a: 'allee-west', b: 'hof', mid: [[244.6, 180]] }, { a: 'hof', b: 'leim', mid: [[244.8, 188], [244.8, 196]] },
      { a: 'hof', b: 'tür:bauwagen', mid: [wagen(1.5, 3.4), wagen(1.55, 2.6)] }, { a: 'suedtor', b: 'hof', mid: [[244.9, 188]] },
      { a: 'suedtor', b: 'hinten-1', mid: [[247.5, BACK]] }, ...along(Object.keys(backs)), { a: 'hinten-6', b: 'osttor', mid: [[334, BACK]] }, { a: 'hinten-3', b: 'see' },
      { a: 'allee-ost', b: 'stuhl' }, { a: 'allee-ost', b: 'draht', mid: [[341, 179], [353, 179]] },
    ],
  },
  places: [
    ganz(place('bleistiftallee', 'Bleistiftallee', 'Eine Straße, die nur aufgezeichnet ist. Alle halten sich an die Linien.', 'haus', [MITTE, 1, ACHSE], 1), [274, 310], [0, 6.6], [177, 190], { pitch: 0.64 }),
    ganz(place('letzter-bauplatz', 'Der letzte Bauplatz', 'Ein Grundriss, darin nur ein Stuhl. Er ist niemandem hier zu klein.', 'schild', [345.5, 1, ACHSE], 2), [339.7, 351.4], [0, 3.4], [167, 177], { yaw: -0.5 }),
    ganz(place('drahtgeflecht', 'Hier kommt noch ein Berg', 'Bis dahin ist es Draht.', 'berg', [364, 2, ACHSE - 2], 3, -Math.PI / 2), [363.7, 375.2], [0, 4.8], [157, 183]),
  ],
};
