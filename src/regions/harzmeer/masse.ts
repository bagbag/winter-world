import { BUBBLE, SEA } from '../../world/table/shapes.ts';
import type { V3 } from '../model.ts';

/** Zollstockbrücke: Glied i liegt mit der Mitte bei x = 20·i, dazwischen steht je ein Bein, außen je ein Brückenkopf. */
export const BRIDGE = { z: 150, link: 20, first: -6, last: 9, x0: -130, x1: 190 } as const;
/** Sandwinde auf dem ebenen Teil der Sandbank */
export const WINCH: V3 = [60, -4.6, 205];
/** Rutsche und Förderer: Hier rieselt es beim Auskippen. */
export const POUR = { x: WINCH[0] - 0.75, y: WINCH[1] + 2.75, z: WINCH[2] } as const;
/** Steg von der Sandbank zur Leuchtturminsel: Anfang im Westen, Oberkante der Bretter, Mitte; Länge und Breite */
export const FOOTBRIDGE = { at: [83.5, -4.92, 202] as V3, length: 31, width: 1.7 } as const;
/** Anleger der Leuchtturminsel: Kopf am Wasser, Oberkante der Bretter; läuft von dort zum Strand */
export const ANLEGER = { at: [126, -4.92, 178] as V3, length: 8.3, width: 2 } as const;
/** Die Luftblase sitzt im Harz, ihr Rand liegt auf dem Meeresspiegel. */
export const DESK: V3 = [BUBBLE.x, SEA.level, BUBBLE.z];
/** Jeden Abend winken Hafen und Leuchtturm einander zu: wohin man schaut und wann. */
export const GREETING = { tower: [124, 196], harbour: [20, 87], from: 21.15, to: 21.9 } as const;
