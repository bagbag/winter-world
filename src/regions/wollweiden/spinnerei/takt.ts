import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { dort } from '../dort.ts';

/* Was sich in der Spinnerei dreht. Bild und Ton lesen beide hier. */
/** Drehung des großen Rads je Sekunde. Der Webstuhl hängt an derselben Welle. Angeschubst saust es, auch wenn niemand am Rad steht. */
const TEMPO = 0.6, SAUST = 4.2, GEMACH = 1.4;
export const SPINNRAD = 'ding:spinnrad';
export const webt = (w: World): boolean => dort(w, 'wollweiden/spinnerei:webstuhl');
/** Die Welle läuft, solange jemand am Rad steht oder webt. */
export const dreht = (w: World): boolean => dort(w, 'wollweiden/spinnerei:rad') || webt(w);
/** `ruhig`: Angeschubst dreht es nur gemächlich. */
export const tempo = (w: World, ruhig = false): number => { const v = dreht(w) ? TEMPO : 0; return v + ((ruhig ? GEMACH : SAUST) - v) * griff(w, SPINNRAD).schwung; };
export const ruehrt = (w: World): boolean => dort(w, 'wollweiden/spinnerei:kessel');
