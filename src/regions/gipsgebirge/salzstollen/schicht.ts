import { clamp } from '../../../core/math.ts';

/** Was im Stollen nach der Weltuhr läuft. Bild und Leute lesen beide hier, damit sie zueinander passen. */
export const FRUEH = 6, SPAET = 14, LOREN = 4;
/** Runden je Lore und Schicht. Eine ganze Zahl, damit abends alle stehen, wo sie morgens losfuhren. */
const RUNDEN = 4;
/** Anteile einer Runde: bis hier wird beladen, von … bis gekippt */
export const BELADEN = 0.08, KIPPEN = [0.52, 0.6] as const;
/** Anteil der Schicht, 0…1 */
export const schicht = (hour: number): number => clamp((hour - FRUEH) / (SPAET - FRUEH));
/** Läuft die Schicht? Dann fahren Turm und Loren. */
export const arbeitet = (hour: number): boolean => hour > FRUEH && hour < SPAET;
/** Im Siebhaus rieselt und packt es eine Stunde länger. */
export const packt = (hour: number): boolean => hour >= FRUEH + 1 && hour < SPAET + 1;
export const runde = (hour: number, lore: number): number => (schicht(hour) * RUNDEN + lore / LOREN) % 1;
const eine = (hour: number, a: number, b: number): boolean => hour > FRUEH && hour < SPAET && Array.from({ length: LOREN }, (_, i) => runde(hour, i)).some((u) => u >= a && u < b);
/** Steht gerade eine Lore zum Beladen in der Kammer? Kippt gerade eine am Trichter? */
export const laedt = (hour: number): boolean => eine(hour, 0, BELADEN);
export const kippt = (hour: number): boolean => eine(hour, ...KIPPEN);

/** Drei Schläge, Pause, einer. Alle siebzig Sekunden. */
export const KLOPFEN = { alle: 70, schlaege: [0, 0.42, 0.84, 1.9] } as const;
/** Sekunden seit dem ersten Schlag */
export const seitKlopfen = (time: number): number => time % KLOPFEN.alle;
