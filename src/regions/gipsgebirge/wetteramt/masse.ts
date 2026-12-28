import type { Lage } from '../ort.ts';

/** Mitte des Siebs auf dem Tisch. Der Gipfel darunter ist auf 9,8 rundum eben. */
export const LAGE: Lage = [20, 45, -205, 0];
/** Oberkante des Siebgewebes über dem Gipfel und Außenradius des Reifens */
export const DECK = 5.4, R = 8;

/** Schreibstube, ein sich nach oben weitender Becher: Höhe, Wandstärke und Außenradius in der Höhe y. Außenbau und Innenraum teilen sie. */
export const BECHER_H = 3.3, BECHER_D = 0.12;
export const rad = (y: number): number => 2.4 + (0.35 * y) / BECHER_H;
/** Offene Front und Tür in Grad beiderseits von vorn, Höhe von Brüstung und Sturz, Platz des Ofens */
export const FRONT = 52, TUER = 15, BRUST = 0.95, STURZ = 2.72, OFEN = [1.3, -1.35] as const;
