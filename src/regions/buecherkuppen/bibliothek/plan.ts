import type { Content } from '../../contract.ts';
import { block, ebene, place, punkt } from '../ort.ts';
import { SCHULGLOCKE, STAND, STARTHEBEL } from './masse.ts';
import { ganz } from '../../umriss.ts';

const { bibliothek: B, schule: S, fliegerrampe: R } = STAND, [hx, hz] = punkt(R, STARTHEBEL.x, STARTHEBEL.z + 0.5);
/** Bibliothek und Schule. Ort, Weg und Grundfläche der Fliegerrampe stehen im Plan der Papiermühle, auf deren Grund sie steht. */
const anSchule = (y: number) => { const [x, z] = punkt(STAND.schule, -4.75, 2.6); return { x, y: STAND.schule.y + y, z }; };
export const plan: Content = {
  // Das Schulhaus selbst; die Tür liegt vor dem Vorbau.
  houses: [{ key: 'dorfschule', name: 'Dorfschule Eselsohr', x: punkt(S, 0.4, 0.55)[0], z: punkt(S, 0.4, 0.55)[1], ry: S.ry, w: 7.4, d: 6.3, floors: 1, style: 'putz', hue: 0.1, roof: 0.6, gable: true, role: 'schule', shell: 'eigen' }],
  blocks: [
    block(B, [-7.3, 7.3, -5.7, 4.6], 10.8), block(B, [-5.2, -3, 5.8, 6.4], 1.1), block(B, [3.9, 5.3, 5.4, 6.1], 1.25),
    // Schulhaus, Glockenturm aus einem Bleistift
    block(S, [-4.3, 4.3, -3.1, 3.1], 5.5), block(S, [-5.5, -4, 0.5, 2], 10.4),
  ],
  decks: [ebene(B, [-7.3, 7.3, -4.7, 4.5], 0.42), ebene(B, [-1.8, 1.8, 4.5, 5.57], 0.24), ebene(B, [-2.2, 2.2, 5.57, 6.3], 0.12)],
  walk: {
    nodes: { eingang: punkt(B, 0, 7.2), lesesaal: punkt(B, 0, 3), schultor: punkt(S, 0.4, 12.8), schulhof: punkt(S, 0.4, 8) },
    links: [
      { a: 'gabel', b: 'eingang', mid: [[-269.5, -141], [-272, -132.3]] }, { a: 'gasse1', b: 'eingang', mid: [[-272, -131.4]] }, { a: 'eingang', b: 'lesesaal' },
      { a: 'eingang', b: 'schultor', mid: [[-287, -130.3], [-292, -128.6]] }, { a: 'schultor', b: 'schulhof' }, { a: 'schulhof', b: 'tür:dorfschule' },
    ],
  },
  things: [{ kind: 'griff', id: 'ding:flieger', place: 'ort:fliegerrampe', name: 'Starthebel', verb: 'Papierflieger starten', sign: 'buch', at: { x: hx, y: R.y + STARTHEBEL.y + 1.1, z: hz }, reach: 1.6, brass: true }, {
    // Die Glocke und ihr Gestell neben dem Dach
    kind: 'griff', id: SCHULGLOCKE, place: 'ort:dorfschule', name: 'Schulglocke Eselsohr', verb: 'Zur Pause läuten', sign: 'glocke', brass: false, reach: 1.8,
    at: anSchule(7), also: [anSchule(8), anSchule(5.6)],
  }],
  places: [
    ganz(place('bibliothek', 'Bibliothek Stille Auflage', 'Bitte leise. Berichtigt: sehr leise.', 'buch', B, 4, 1, 28), [-289.9, -272.1], [0.4, 12.3], [-146.9, -134.5], { pitch: 0.58 }),
    ganz(place('dorfschule', 'Dorfschule Eselsohr', 'Eins und eins ist zwei. Ungefähr. Geprüft von Bruder Fußnote.', 'glocke', S, 3, 2), [-308.8, -291.9], [0.4, 10.8], [-146.4, -128.2]),
  ],
};
