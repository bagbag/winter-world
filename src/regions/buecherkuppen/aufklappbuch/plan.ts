import type { Spot } from '../../../contract.ts';
import type { Content } from '../../contract.ts';
import { block, ebene, place, schraege } from '../ort.ts';
import { BILDER, BILD_DING, BUCH, HALB, RAND, TREPPE, TREPPENLAUF, VORLESER, seite, stelle } from './masse.ts';
import { ganz } from '../../umriss.ts';

const { w, d } = HALB, { v, b, fuss } = TREPPE;
/** Vor dem stehenden Bild und auf der Seite, wo es flach liegt */
const vorn = (u: number, hoch: number, v: number): Spot => { const [x, z] = stelle(u, v); return { x, y: seite(u) + hoch, z }; };
const DINGE = [['Schiff aus Papier', 'Schiff anstupsen'], ['Burg aus Papier', 'Ans Burgtor klopfen'], ['Drache aus Papier', 'Drachen kitzeln']] as const;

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
  things: BILDER.map(({ u }, i) => ({
    kind: 'griff', id: BILD_DING[i]!, place: 'ort:aufklappbuch', name: DINGE[i]![0], verb: DINGE[i]![1], sign: 'buch', at: vorn(u, 2.4, -2.9), also: [vorn(u, 5.8, -4), vorn(u, 0.5, -6), vorn(u, 0.5, -9)], reach: 3.6, brass: false,
    // Kopf, Flügel und die Wolken, die er niest. Die Mitte liegt vor dem Klotz, sonst wiche die Kamera nach oben aus.
    ...(BILD_DING[i] === 'ding:papierdrache' && { blick: { at: vorn(u - 0.5, 5.2, -2), height: 14, width: 13 } }),
  })),
  places: [ganz(place('aufklappbuch', 'Aufgeschlagenes Buch', 'Wer eine Zeile schafft, dem springt das Bild entgegen. Bitte Füße abtreten, aber nicht an den Seiten.', 'buch', BUCH, 4, 1, 40), [-313.5, -238.5], [0, 9], [-116, -78])],
};
