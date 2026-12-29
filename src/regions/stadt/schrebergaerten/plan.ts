import type { Spot } from '../../../contract.ts';
import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ELEFANT } from './eisspiel.ts';
import { GARTENBAHN } from './meisenzug.ts';
import { ZWERGE } from './zwergenspiel.ts';
import { ganz } from '../../umriss.ts';

const bei = (x: number, z: number, orte: readonly (readonly [number, number, number])[]): readonly Spot[] => orte.map(([a, y, b]) => ({ x: x + a, y, z: z + b }));
/** Mitten der Gärten wie in index.ts. Mehrere Stellen, damit überall auf der Versammlung, am Eis und auf dem Beet ein Tipp zählt. */
const zwerge = bei(26, 70.6, [[0.5, 0.5, 2.3], [-0.8, 0.5, 1.7], [1.9, 0.5, 1.7], [0.5, 0.7, 0.5], [0.5, 0.5, 3.1]]);
const elefant = bei(19, 70.6, [[1.35, 1, 2.1], [1.05, 0.6, 2.45], [1.35, 1.7, 1.6]]);
const bahn = bei(-16.5, 70.6, [[0, 0.7, 1.8], [-1.6, 0.7, 2.3], [-1.6, 0.7, 1], [1.5, 0.7, 2.2], [1.7, 1.2, 1.2]]);

export const plan: Content = {
  things: [
    { kind: 'griff', id: ZWERGE.id, place: 'ort:gärten', name: 'Gartenzwerge', verb: 'Zwerge ertappen', sign: 'zwerg', at: zwerge[0]!, also: zwerge.slice(1), reach: 0.95, brass: false },
    { kind: 'griff', id: ELEFANT.id, place: 'ort:gärten', name: 'Elefant im Eis', verb: 'Den Elefanten kitzeln', sign: 'eis', at: elefant[0]!, also: elefant.slice(1), reach: 0.85, brass: false },
    { kind: 'griff', id: GARTENBAHN.id, place: 'ort:gärten', name: 'Gartenbahn', verb: 'Mit der Gartenbahn spielen', sign: 'zug', at: bahn[0]!, also: bahn.slice(1), reach: 1, brass: false },
  ],
  places: [ganz(place('gärten', 'Schrebergärten', 'Im Winter wird hier vor allem verglichen.', 'tanne', [-16, 1, 68.5], 2), [-26.5, -3], [0, 3.8], [66, 73])],
};
