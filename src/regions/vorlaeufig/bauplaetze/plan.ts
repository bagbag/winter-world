import type { Content, NodeName, Walk } from '../../contract.ts';
import type { XZ } from '../../../core/path.ts';
import { place } from '../ort.ts';
import { ACHSE, HAEUSER, MITTE } from './lage.ts';

/** Gehwege beiderseits der Allee und die Zebrastreifen, x wie in allee.ts */
const SOUTH = ACHSE + 5, NORTH = ACHSE - 5, ZEBRA = [MITTE - 15.4, MITTE + 20.4] as const;
/** Vor der Pforte: Das Haus steht links auf dem Grundstück. */
const doors: Record<NodeName, XZ> = Object.fromEntries(HAEUSER.map((h, i) => [`platz-${i + 1}`, [h.x - Math.cos(h.ry) * 2.9, h.z + Math.cos(h.ry) * 6.6]]));
const nodes: Record<NodeName, XZ> = {
  ...doors,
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
 * Die acht Häuser stehen nicht unter `houses`, solange der Kern `shell: 'eigen'` nicht beachtet: Er setzte sonst fertige Häuser darüber.
 * Sie fehlen auch in `blocks`, denn ihr Schatten läge schon auf dem leeren Platz.
 */
export const plan: Content = {
  blocks: [
    { x: 236.5, z: ACHSE + 11, ry: 0.12, w: 7.3, d: 3.4, top: 5.4, solid: true }, // Bauwagen
    { x: 301.2, z: ACHSE - 8.5, ry: -0.1, w: 4.2, d: 2.4, top: 1.6, solid: true }, // Zeichentisch
    { x: 238, z: ACHSE + 24.5, ry: 0.3, w: 3, d: 3, top: 2.6, solid: true }, // Leimtopf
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
      { a: 'allee-ost', b: 'stuhl' }, { a: 'allee-ost', b: 'draht', mid: [[341, 179], [353, 179]] },
    ],
  },
  places: [
    place('bleistiftallee', 'Bleistiftallee', 'Eine Straße, die nur aufgezeichnet ist. Alle halten sich an die Linien.', 'haus', [MITTE, 1, ACHSE], 1),
    place('letzter-bauplatz', 'Der letzte Bauplatz', 'Ein Grundriss, darin nur ein Stuhl. Er ist niemandem hier zu klein.', 'schild', [345.5, 1, ACHSE], 2),
    place('drahtgeflecht', 'Hier kommt noch ein Berg', 'Bis dahin ist es Draht.', 'berg', [364, 2, ACHSE - 2], 3, -Math.PI / 2),
  ],
};
