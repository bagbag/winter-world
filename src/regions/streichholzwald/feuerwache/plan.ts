import type { Content } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { ort } from '../ort.ts';
import { ganz } from '../../umriss.ts';

/** Fuß des Turms auf der eben gemachten Kuppe */
export const WACHE: V3 = [-270.3, 5, -14];
const [X, , Z] = WACHE;
/** Auf der Wiese vor der Wache steht der alte Spritzenwagen, wenn er nicht gebraucht wird (`sim/loeschen/pumpe.ts`). */
export const SPRITZENWAGEN = { x: X + 1.9, z: Z + 6.5, ry: Math.PI / 2 } as const;

export const plan: Content = {
  blocks: [
    { x: X, z: Z, ry: 0, w: 6.4, d: 6.4, top: 16, solid: true }, // Turm
    { x: X - 6, z: Z, ry: 0, w: 4.7, d: 5, top: 4.7, solid: true }, // Wachhäuschen
    { x: X + 6.4, z: Z + 1.5, ry: 0, w: 4.1, d: 0.4, top: 2.6, solid: true }, // Hakenwand
    { x: X + 8.3, z: Z + 3.5, ry: 0, w: 1.7, d: 1.2, top: 0.5, solid: true }, // Sandkiste
  ],
  // Die Tür liegt mitten im Tor.
  houses: [{ key: 'wachhaus', name: 'Wachhäuschen', x: X - 6, z: Z, ry: 0, w: 4.7, d: 5, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' }],
  walk: {
    nodes: { eimer: [X + 6.55, Z + 3.4], tor: [X - 6, Z + 3.5] },
    // Hinter der Hakenwand vorbei nach vorn, dann an den Schneebällen entlang
    links: [{ a: 'wache', b: 'eimer', mid: [[X + 3.65, Z - 0.6], [X + 3.65, Z + 3.4]] }, { a: 'eimer', b: 'tor', mid: [[X + 3.8, Z + 3.9], [X - 1.6, Z + 5]] }, { a: 'tor', b: 'tür:wachhaus' }],
  },
  // Die Quaste am Seil über der Hakenwand, der Eimer darunter und oben die Glocke
  things: [{ kind: 'griff', id: 'ding:feuerglocke', place: 'ort:feuerwache', name: 'Glocke der Feuerwache', verb: 'Die Feuerglocke läuten', sign: 'glocke', at: { x: X + 4.35, y: WACHE[1] + 3.8, z: Z + 0.5 }, also: [{ x: X + 6.55, y: WACHE[1] + 1.5, z: Z + 2.3 }, { x: X + 4.35, y: WACHE[1] + 14.8, z: Z + 0.9 }], reach: 1.8, brass: true }],
  places: [ganz(ort('feuerwache', 'Feuerwache Schwefelhöhe', 'Acht Haken, ein Eimer. Gebraucht wurde er noch nie.', 'glocke', [X, 14, Z], 1, 38), [-278.9, -261.7], [4.8, 25], [-17.2, -9.6])],
};
