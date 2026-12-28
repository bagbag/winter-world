import type { World } from '../../../sim/world.ts';
import { dort } from '../dort.ts';

/* Was sich in der Spinnerei dreht. Bild und Ton lesen beide hier. */
/** Drehung des großen Rads je Sekunde. Der Webstuhl hängt an derselben Welle. */
export const TEMPO = 0.6;
export const webt = (w: World): boolean => dort(w, 'wollweiden/spinnerei:webstuhl');
/** Die Welle läuft, solange jemand am Rad steht oder webt. */
export const dreht = (w: World): boolean => dort(w, 'wollweiden/spinnerei:rad') || webt(w);
export const ruehrt = (w: World): boolean => dort(w, 'wollweiden/spinnerei:kessel');
