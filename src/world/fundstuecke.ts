/** Was der Erbauer auf dem vorderen Rahmen liegen ließ. Bild, Orte und Adventskalender lesen dieselbe Lage. */
import { TABLE } from './table/regions.ts';

/** Oberkante des Rahmens und die Mitte seiner vorderen Leiste */
export const RAHMEN = -5.6, VORN = TABLE.z1 + 4;
export const KEKS = { x: 36, y: RAHMEN + 0.4, z: VORN - 0.1 } as const;
export const FARBEN = { x: 52, y: RAHMEN + 1, z: VORN } as const;
