/** Wo auf der Katzenwarte was steht. Reine Zahlen in Tischkoordinaten. Das Gelände ist hier eben auf y = 0. */
import type { V3 } from '../../model.ts';
import type { Fuß } from '../lage.ts';
import { ABDRUCK, NAPF } from './haltungen.ts';

/** Außenkante des Tischrahmens rechts (HALF_X 380 + Rahmen 8), Oberkante wie in view/room.ts */
export const KATZENPLATZ = { at: [388, -5.6, 19] as V3, ry: -Math.PI / 2 } as const;
/** Punkt aus der Sicht der Katze in Tischkoordinaten */
const vonIhr = (p: V3): Pick<Fuß, 'x' | 'z'> => ({ x: KATZENPLATZ.at[0] - p[2], z: KATZENPLATZ.at[2] + p[0] });
const napf = vonIhr(NAPF);

/** Dorfplatz und Kran hängen an der Katze: Pfote und Fressen müssen treffen. */
export const DORFPLATZ: Fuß = { ...vonIhr(ABDRUCK), ry: -Math.PI / 2 };
export const FISCHKRAN: Fuß = { x: napf.x - 7.6, z: napf.z, ry: Math.PI / 2 };
export const AUSGUCK: Fuß = { x: 355, z: 15, ry: Math.PI / 2 };
export const WARNTAFEL: Fuß = { x: 362.5, z: 8.5, ry: -Math.PI / 2 + 0.25 };
export const SCHUTZRAUM: Fuß = { x: 352, z: 32, ry: 1.95 };
export const GABENTISCH: Fuß = { x: 373.6, z: 33.4, ry: Math.PI / 2 };
