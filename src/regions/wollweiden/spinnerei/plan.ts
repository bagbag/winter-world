import type { Thing } from '../../../contract.ts';
import type { Content, Deck } from '../../contract.ts';
import { place, von, wohnung } from '../ort.ts';
import { mütze } from './lupfen.ts';
import { ganz } from '../../umriss.ts';
import { SPINNRAD } from './takt.ts';

/** Mützenhäuser: x, z, Drehung, dann Tür quer, Breite, Tiefe und die Höhe des Geländes */
const MÜTZEN = [
  ['zwei-rechts', 'Zwei rechts', [-241, 140, 1.1], 1.1, 4, 0], ['zwei-links', 'Zwei links', [-220, 141.5, -0.95], -1.06, 4.2, 0.059], ['eine-fallen', 'Eine fallen gelassen', [-245, 149.5, 0.9], 0.91, 3.8, 0.061],
] as const;
/** Boden der Spinnerei bei -235, 125 im Modell: Mitte, Breite, Tiefe, Höhe */
const boden = (x: number, z: number, w: number, d: number, y: number): Deck => ({ area: { x: -235 + x, z: 125 + z, ry: 0, w, d }, height: () => y });

/** Halbe Breite, halbe Tiefe und Scheitel jeder Mütze */
const KAPPE = { 'zwei-rechts': [2.3, 2, 5.7], 'zwei-links': [2.2, 2.1, 6.3], 'eine-fallen': [1.9, 1.9, 7.3] } as const;

/** Grundflächen zu den Bauwerken in index.ts. Die Leinen lassen Leute durch. */
export const plan: Content = {
  blocks: [
    { x: -238, z: 124, ry: 0, w: 8.4, d: 6.7, top: 10.5, solid: true },
    { x: -231, z: 125.5, ry: 0, w: 6.2, d: 8.4, top: 13.7, solid: true },
    { x: -226.7, z: 124.7, ry: 0, w: 2.7, d: 5.2, top: 0.8, solid: true },
    { x: -244.65, z: 124.25, ry: 0, w: 4.9, d: 5.1, top: 3.5, solid: true },
    { x: -251.5, z: 128, ry: 0.35, w: 8.4, d: 1.8, top: 3.2, solid: false },
    { x: -250, z: 132.5, ry: 0.35, w: 8.4, d: 1.8, top: 3.2, solid: false },
    { x: -230, z: 138.5, ry: 0, w: 5, d: 5, top: 2.9, solid: true },
    { x: -241, z: 140, ry: 1.1, w: 4.9, d: 4.4, top: 5.7, solid: true },
    { x: -245, z: 149.5, ry: 0.9, w: 4.2, d: 4.2, top: 7.3, solid: true },
    { x: -220, z: 141.5, ry: -0.95, w: 4.6, d: 4.5, top: 6.3, solid: true },
    { x: -223, z: 134, ry: 0, w: 0.9, d: 0.9, top: 4.1, solid: true },
    { x: -204.5, z: 129.8, ry: 0.25, w: 3.6, d: 1, top: 1.4, solid: true },
  ],
  houses: MÜTZEN.map(([key, name, at, tx, d]) => wohnung(key, name, at, [tx, d / 2 + 0.3], 2.2, d)),
  decks: [
    boden(-3, -1, 8, 6.4, 0.39), boden(-2.3, 2.7, 3.6, 1, 0.17), boden(-9.55, -0.8, 5.2, 5, 0.12),
    boden(8.3, -0.6, 2.7, 4.5, 0.8), { area: { x: -226.7, z: 127.15, ry: 0, w: 1, d: 1 }, height: (_x, z) => Math.min(0.76, 0.36 + 0.2 * Math.max(0, Math.floor((127.63 - z) / 0.35))) },
    ...MÜTZEN.map(([, , [x, z, ry], tx, d, y]): Deck => { const [cx, cz] = von(x, z, ry)(tx, d / 2 + 0.4); return { area: { x: cx, z: cz, ry, w: 1, d: 0.8 }, height: () => y + 0.155 }; }),
  ],
  walk: {
    nodes: { platz: [-230, 133.6], stube: [-237, 129], rampe: [-225.4, 129], leine: [-245.4, 130.4], brunnen: [-234.4, 138.5], bank: [-205, 132.4] },
    links: [
      { a: 'platz', b: 'stube' }, { a: 'platz', b: 'rampe' }, { a: 'stube', b: 'leine' }, { a: 'platz', b: 'brunnen', mid: [[-234.2, 134.6]] }, { a: 'brunnen', b: 'dorf-süd', mid: [[-234.4, 143]] },
      { a: 'tür:zwei-rechts', b: 'brunnen', mid: [[-236.6, 140.6]] },
      { a: 'tür:zwei-links', b: 'platz', mid: [[-224.6, 142.2], [-225.6, 136]] }, { a: 'tür:zwei-links', b: 'dorf-süd', mid: [[-224.6, 143.6]] },
      { a: 'tür:zwei-links', b: 'dorf-ost', mid: [[-224.6, 142.2], [-225, 135], [-224.4, 132.6], [-222, 132.4]] },
      { a: 'tür:eine-fallen', b: 'dorf-süd' },
      { a: 'rampe', b: 'halt', mid: [[-222.6, 126], [-222, 121]] },
      { a: 'platz', b: 'dorf-ost', mid: [[-223, 132.4]] },
      // Quert das Ende der Landstraße, dann südlich am Schal vorbei zu den Mühlen.
      { a: 'dorf-ost', b: 'bank', mid: [[-210, 133.6]] }, { a: 'bank', b: 'mühlweg', mid: [[-203.6, 135], [-199, 135]] },
    ],
  },
  // Die Mütze ringsum und ihr Scheitel. Unten an der Tür klopft man wie bei jedem Haus.
  things: [...MÜTZEN.map(([key, , [x, z, ry], , , boden]): Thing => {
    const [b, t, top] = KAPPE[key], um = von(x, z, ry), punkt = (u: number, v: number, y: number) => { const [px, pz] = um(u, v); return { x: px, y: boden + y, z: pz }; };
    const [at, ...also] = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([u, v]) => punkt(u! * (b + 0.35), v! * (t + 0.35), 4));
    return { kind: 'griff', id: mütze(key), place: 'ort:masche', name: ({ 'zwei-rechts': 'Mütze mit Bommelrest', 'zwei-links': 'Mütze mit Ohrenklappen', 'eine-fallen': 'Zipfelmütze' } as const)[key], verb: 'Mütze lüpfen', sign: 'garn', at: at!, also: [...also, punkt(0, 0, top + 0.2)], reach: 2, brass: false };
  }), {
    // Nabe und Kranz des großen Rads am Turm
    kind: 'griff', id: SPINNRAD, place: 'ort:spinnerei', name: 'Das große Spinnrad', verb: 'Am Spinnrad drehen', sign: 'garn', brass: false, reach: 1.8,
    at: { x: -231, y: 4.5, z: 129.1 }, also: Array.from({ length: 8 }, (_, i) => ({ x: -231 + Math.cos((i * Math.PI) / 4) * 2.7, y: 4.5 + Math.sin((i * Math.PI) / 4) * 2.7, z: 129.1 })),
  }],
  places: [
    ganz(place('masche', 'Masche', 'Ein Dorf unter Mützen. Eine sucht noch ihren Bommel.', 'garn', [-232, 4, 134], 1), [-248, -216.6], [0, 13.7], [118, 151]),
    ganz(place('spinnerei', 'Spinnerei Masche', 'Das ganze Haus ist ein Spinnrad. Bitte nicht am Dach ziehen.', 'garn', [-235, 5, 125], 2), [-247.4, -225], [0, 13.7], [119.8, 129.8]),
    ganz(place('deichbank', 'Bank am Deich', 'Komme gleich. Noch zwölf Reihen.', 'schal', [-205, 1.5, 130], 2), [-207.6, -202.6], [0.6, 2.8], [128.4, 131.4]),
  ],
};
