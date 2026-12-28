import { smooth } from '../../../core/math.ts';
import { leuchtet } from '../../../sim/stories/leuchtturm.ts';
import type { World } from '../../../sim/world.ts';

/* Wann der Turm leuchtet und der Korb fährt. Bild und Quast lesen dasselbe. Ohne three. */

/** Brennt die Kerze? Quast zündet um 16 Uhr an und wacht bis 7 Uhr. Bis seine Geschichte so weit ist, bleibt der Turm dunkel und Quast putzt. */
export const burning = (w: World): boolean => leuchtet(w) && (w.hour >= 16 || w.hour < 7);
/** Höhe des Essenskorbs von 0 (unten) bis 1: abends hinauf, nach dem Frühstück leer hinunter */
export const basket = (h: number): number => Math.min(1, smooth(17.2, 17.8, h) + smooth(7, 6.4, h));
/** Quast steht an der Winde, solange der Korb fährt. */
export const hoisting = (h: number): boolean => (h >= 17.1 && h < 17.85) || (h >= 6.3 && h < 7.05);
