import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { AMTSWEG, BANK, BODEN, DOSE, GRATWEG, LAMPE, LAMPENWEG, LEUCHTEN, SCHALTER, STEIG, STEIGLEUCHTEN, TALWEG, steigFloor } from './lage.ts';
import { ganz } from '../../umriss.ts';

const mitte = (a: number, b: number): number => (a + b) / 2, inner = <T>(p: readonly T[]): readonly T[] => p.slice(1, -1);

/** Am Schalter von allen Seiten, oben an der Lampe rundum */
const knipsen = [...[-1, 1].map((s) => ({ x: SCHALTER.x, y: SCHALTER.y + 1.9, z: SCHALTER.z + s * 2.1 })), ...[0, 1, 2, 3].map((i) => ({ x: LAMPE.x + 7.6 * Math.sin((i * Math.PI) / 2), y: LAMPE.y + 7, z: LAMPE.z + 7.6 * Math.cos((i * Math.PI) / 2) }))];

/** Das Land zwischen den Orten: Was der Stollen fördert, liegt auf den Wegen und leuchtet auf dem Gipfel. */
export const plan = {
  places: [
    ganz(place('salzlampe', 'Die Salzlampe', 'Der Gipfel ist aus Salz und hat ein Kabel. Abends geht er an.', 'berg', [LAMPE.x, LAMPE.y + 9, LAMPE.z], 1, 40), [78, 94], [41, 63.4], [-212, -198]),
    ganz(place('schnurschalter', 'Schalter für den Berg', 'Zum Einschalten bitte zu zweit springen.', 'schild', [SCHALTER.x, SCHALTER.y + 1, SCHALTER.z], 2, 20), [66, 86], [7.8, 15], [-175.5, -160.3]),
  ],
  things: [{ kind: 'griff', id: 'ding:bergschalter', place: 'ort:schnurschalter', name: 'Schalter für den Berg', verb: 'Den Berg anknipsen', sign: 'schild', at: knipsen[1]!, also: [knipsen[0]!, ...knipsen.slice(2)], reach: 3, brass: false }],
  blocks: [
    { x: LAMPE.x, z: LAMPE.z, ry: 0, w: LAMPE.fuss * 1.8, d: LAMPE.fuss * 1.8, base: LAMPE.y - 3, top: 23.5, solid: true },
    { x: DOSE.x, z: DOSE.z - 1.6, ry: 0, w: DOSE.w, d: 4, top: 7, solid: true },
    { x: SCHALTER.x, z: SCHALTER.z, ry: 0, w: SCHALTER.w, d: SCHALTER.d, top: SCHALTER.h, solid: true },
    { x: BANK.x, z: BANK.z, ry: 0, w: BANK.w, d: BANK.d, top: STEIG.y + BANK.h, solid: true },
    // Wartehalle: Rückwand und Vordach
    { x: BANK.x, z: STEIG.z1 - 0.3, ry: 0, w: 5.8, d: 0.4, top: 3.6, solid: true },
    { x: BANK.x, z: STEIG.z1 - 1.6, ry: 0, w: 5.8, d: 2.2, base: BODEN + STEIG.y + 2.75, top: 0.45, solid: true },
    // Das Kabel hat keinen Körper: Es liegt flach am Boden und verdeckt nichts.
    ...LEUCHTEN.map(([x, z]) => ({ x, z, ry: 0, w: 0.6, d: 0.6, top: 3, solid: true })),
    ...STEIGLEUCHTEN.map((x) => ({ x, z: STEIG.z1 - 0.3, ry: 0, w: 0.6, d: 0.6, top: STEIG.y + 3, solid: true })),
  ],
  decks: [{ area: { x: mitte(STEIG.x0, STEIG.x1), z: mitte(STEIG.z0, STEIG.z1), ry: 0, w: STEIG.x1 - STEIG.x0, d: STEIG.z1 - STEIG.z0 }, height: () => BODEN + STEIG.y }, { area: { x: STEIG.treppe, z: STEIG.z1 + 0.45, ry: 0, w: 1.8, d: 0.9 }, height: (_: number, z: number) => steigFloor(z) }],
  // Die Anschlüsse an Verladung, Drahtfenster und Talstation stehen in deren Plänen.
  walk: {
    nodes: {
      halt: [66.6, -147], steigtreppe: [STEIG.treppe, -143.2], haltbank: [BANK.x, -147], schalter: [70, -158.9], bergtor: TALWEG[0]!, berggabel: TALWEG.at(-1)!, gipfel: GRATWEG[0]!, drahtweg: GRATWEG.at(-1)!,
    },
    links: [
      { a: 'steigtreppe', b: 'halt', mid: [[STEIG.treppe, -147]] }, { a: 'halt', b: 'haltbank' },
      { a: 'bergtor', b: 'schalter' }, { a: 'bergtor', b: 'berggabel', mid: inner(TALWEG) },
      { a: 'berggabel', b: 'gipfel', mid: inner(LAMPENWEG) }, { a: 'berggabel', b: 'treppenfuß', mid: AMTSWEG.slice(1) },
      { a: 'gipfel', b: 'drahtweg', mid: inner(GRATWEG) }, 
    ],
  },
} as const satisfies Content;
