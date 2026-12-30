import { TAU, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { ThingId } from '../../../contract.ts';
import type { Person } from '../../../sim/people.ts';
import { leuchtet } from '../../../sim/stories/leuchtturm.ts';
import type { World } from '../../../sim/world.ts';
import { TOWER } from './masse.ts';

/* Wann der Turm leuchtet und der Korb fährt. Bild und Quast lesen dasselbe. Ohne three. */

/** Brennt die Kerze? Quast zündet um 16 Uhr an und wacht bis 7 Uhr. Bis seine Geschichte so weit ist, bleibt der Turm dunkel und Quast putzt. */
export const burning = (w: World): boolean => leuchtet(w) && (w.hour >= 16 || w.hour < 7);
/** Was man oben am Turm antreffen kann: die brennende Kerze, Quast mit seiner Taschenlampe, Quast bei Sturm im Treppenhaus, oder nur die Möwe. */
export type Oben = 'flamme' | 'quast' | 'treppenhaus' | 'möwe';
export const TURMSPITZE: ThingId = 'ding:turmspitze';
/** Sekunden, die die Möwe auf einen Tipp für ihre Runde um die Spitze braucht */
export const RUNDFLUG = 3.4;
export const quast = (w: World): Person | undefined => w.people.list.find((p) => p.name === 'Leuchtturmwärter Quast');
export function oben(w: World): Oben {
  if (burning(w)) return 'flamme';
  const p = quast(w), [x, , z] = TOWER;
  if (!p?.awake || (w.hour < 15.75 && w.hour >= 7.1)) return 'möwe';
  if (p.visible && Math.hypot(p.x - x, p.z - z) < 3.1) return 'quast';
  return w.weather.kind === 'sturm' ? 'treppenhaus' : 'möwe';
}
/** Drei weiche Blitze nach einem Tipp, höchstens einer je Sekunde */
export const BLITZE = 3;
export const blitz = (seit: number): number => (seit < 0.1 || seit > 0.1 + BLITZE ? 0 : Math.sin(((seit - 0.1) % 1) * Math.PI) ** 2);
/** Im dunklen Turm sucht jemand mit der Taschenlampe ein Streichholz: ein kleiner Schein, der kommt und geht. */
export const sucht = (w: World): number => { const t = w.time % 11; return 0.62 * smooth(0, 1.4, t) * smooth(7, 5.4, t) * (1 + 0.12 * Math.sin(w.time * 2.3)); };
/** Sekunden je Umdrehung des Spiegels */
const ROUND = 20;
/** Im Film führt das Drehbuch den Spiegel. Sonst null: Er dreht sich von selbst. */
export const spiegel = perWorld('harzmeer/leuchtturm/spiegel', () => ({ hand: null as ((w: World) => number) | null }));
/** Wohin die Mulde des Löffels bei brennender Kerze zeigt, rad; 0 ist +z */
export const spiegelZu = (w: World): number => spiegel(w).hand?.(w) ?? ((w.time / ROUND) % 1) * TAU;
/** Höhe des Essenskorbs von 0 (unten) bis 1: abends hinauf, nach dem Frühstück leer hinunter */
export const basket = (h: number): number => Math.min(1, smooth(17.2, 17.8, h) + smooth(7, 6.4, h));
/** Quast steht an der Winde, solange der Korb fährt. */
export const hoisting = (h: number): boolean => (h >= 17.1 && h < 17.85) || (h >= 6.3 && h < 7.05);
