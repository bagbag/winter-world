import type { Model, V3 } from '../../model.ts';
import { drahtfenster } from './drahtfenster.ts';
import { hof } from './hof.ts';
import { kaue } from './kaue.ts';
import { siebhaus } from './siebhaus.ts';
import { stollen } from './stollen.ts';
import { foerderturm } from './turm.ts';
import { ARM, salzhaufen, verladung } from './verladung.ts';

export { drahtfenster } from './drahtfenster.ts';
export { KIPPE, LADEN, LOREN, hof, lore, lorenweg } from './hof.ts';
export { kaue } from './kaue.ts';
export { siebhaus } from './siebhaus.ts';
export { stollen } from './stollen.ts';
export { foerderturm } from './turm.ts';
export { heapHeight, salzhaufen, verladung } from './verladung.ts';

/** Mitte des Stollenmunds auf dem Tisch; alle Lagen sind von hier aus gerechnet, +z zum Betrachter. */
export const ORIGIN: V3 = [90, 0, -140];
// Jedes Bauwerk hat seinen eigenen Zustand, die Liste gibt deshalb nur Form und Lage weiter.
export type Placed = { readonly model: Model<never>; readonly at: V3; readonly ry: number };
const PIVOT: V3 = [-33.5, 0, -6.6];

/** Lagevorschlag. Höhen gelten über dem örtlichen Boden, der im Hof eben sein muss. */
export const SITE: readonly Placed[] = [
  { model: stollen, at: [0, 0, 0], ry: 0 },
  { model: hof, at: [0, 0, 0], ry: 0 },
  { model: foerderturm, at: [-14.5, 0, 3], ry: 0 },
  { model: siebhaus, at: [-25, 0, 3], ry: 0 },
  { model: salzhaufen, at: [PIVOT[0], 0, PIVOT[2] + ARM + 2.4], ry: 0 },
  { model: verladung, at: PIVOT, ry: 0 },
  { model: kaue, at: [13.6, 0, 6.4], ry: -0.3 },
  { model: drahtfenster, at: [60, 0, -30], ry: 0 },
];
/** Die Ringbahn müsste am Löffel hier vorbeiführen (Gleismitte, Tischkoordinaten). */
export const RING_AT = { x: ORIGIN[0] + PIVOT[0], z: ORIGIN[2] + PIVOT[2] - ARM } as const;
