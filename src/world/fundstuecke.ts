/** Was der Erbauer auf dem vorderen Rahmen liegen ließ. Bild, Orte und Adventskalender lesen dieselbe Lage. */
import { TABLE } from './table/regions.ts';

/** Oberkante des Rahmens und die Mitte seiner vorderen Leiste */
export const RAHMEN = -5.6, VORN = TABLE.z1 + 4;
export const KEKS = { x: 36, y: RAHMEN + 0.4, z: VORN - 0.1 } as const;
/** Mitte des Pinsels, x von 60 bis 85 */
export const PINSEL = { x: 71, y: RAHMEN + 1, z: VORN } as const;
/** Dorthin schaut man, wenn auf dem Hocker an der linken Kante jemand sitzt. */
export const HOCKERBLICK = { x: TABLE.x0 - 4, y: 9, z: -60 } as const;
/** Sitzfläche des Hockers am linken Tischrand: Mitte und Oberkante, der Sitz misst 30 */
export const HOCKER = { x: TABLE.x0 - 30, y: -14.6, z: -60 } as const;
export const FARBEN = { x: 52, y: RAHMEN + 1, z: VORN } as const;
/** Klappe in der Rückseite des Gipsgebirges, für steckengebliebene Züge: Mitte ihrer Schauseite, sie blickt nach −z */
export const KLAPPE = { x: 20, y: 1.4, z: TABLE.z0 - 2.1, w: 10.4, h: 8.4 } as const;
/** Sekunden nach dem Klopfen, in denen von innen geantwortet wird. Bild und Klang lesen denselben Takt. */
export const ANTWORT = [1.1, 1.42, 1.74] as const, ANTWORT_JE = 2.3;
