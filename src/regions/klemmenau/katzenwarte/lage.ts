/** Wo auf der Katzenwarte was steht. Reine Zahlen in Tischkoordinaten. Das Gelände ist hier eben auf y = 0. */
import type { V3 } from '../../model.ts';
import type { Fuß } from '../lage.ts';
import { ABDRUCK, NAPF } from './haltungen.ts';

/** Außenkante des Tischrahmens rechts (HALF_X 380 + Rahmen 8), Oberkante wie in view/room.ts */
export const KATZENPLATZ = { at: [388, -5.6, 19] as V3, ry: -Math.PI / 2 } as const;
/** Punkt aus der Sicht der Katze in Tischkoordinaten */
const vonIhr = (p: V3): Pick<Fuß, 'x' | 'z'> => ({ x: KATZENPLATZ.at[0] - p[2], z: KATZENPLATZ.at[2] + p[0] });
const napf = vonIhr(NAPF);

/** Wohin man schaut, wenn sie da ist */
export const KATZENKOPF = [KATZENPLATZ.at[0] - 3, KATZENPLATZ.at[2]] as const;
/** Dorfplatz und Kran hängen an der Katze: Pfote und Fressen müssen treffen. */
export const DORFPLATZ: Fuß = { ...vonIhr(ABDRUCK), ry: -Math.PI / 2 };
export const FISCHKRAN: Fuß = { x: napf.x - 7.6, z: napf.z, ry: Math.PI / 2 };
/** Glocke und Fahne im Ausguck lassen sich antippen. */
export const KATZENGLOCKE = 'ding:katzenglocke';
export const AUSGUCK: Fuß = { x: 355, z: 15, ry: Math.PI / 2 };
/** Im Mastkorb: Höhe des Bodens. Am Fernrohr steht man hinter dem Okular, das sich um ROHR dreht. Glocke, Fahne und Leiterluke von der Mitte aus. */
export const KORB = 9.12, ROHR = [0, 2.72] as const, AN_DER_GLOCKE = [2.45, -0.62] as const, AN_DER_FAHNE = [-2.12, 1.26] as const, LUKE = [0, -0.82] as const;
/** Schwenk des Fernrohrs beim Suchen und wo man dafür steht */
export const schwenk = (zeit: number): number => 0.6 * Math.sin(zeit * 0.11);
export const amRohr = (ry: number): readonly [number, number] => [ROHR[0] - Math.sin(ry) * 1.42, ROHR[1] - Math.cos(ry) * 1.42];
/** Treppe aus Stecknadeln: Winkel und Höhe der Stufe `i` von 0 bis 14 */
export const stufe = (i: number): readonly [winkel: number, höhe: number] => [2.5 + i * 0.235, 0.22 + i * 0.225];
export const WARNTAFEL: Fuß = { x: 362.5, z: 8.5, ry: -Math.PI / 2 + 0.25 };
export const SCHUTZRAUM: Fuß = { x: 352, z: 32, ry: 1.95 };
/** Plätze auf den Bänken im Schutzraum: x, z, Blickrichtung */
export const BÄNKE = [[-3.13, 1.25, Math.PI / 2], [-3.13, 0.3, Math.PI / 2], [-3.13, -0.65, Math.PI / 2], [3.13, 1.25, -Math.PI / 2], [3.13, 0.3, -Math.PI / 2], [-0.9, -2.5, 0], [0.4, -2.5, 0]] as const;
/** An der Kurbel der Winde */
export const KURBEL = [1.95, -1.25] as const;
export const GABENTISCH: Fuß = { x: 373.6, z: 33.4, ry: Math.PI / 2 };
