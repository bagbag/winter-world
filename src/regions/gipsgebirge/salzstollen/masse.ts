import type { Lage } from '../ort.ts';

/** Mitte des Stollenmunds; der Hof liegt eben auf Bahnhöhe. Arealkoordinaten zählen von hier, +z zum Betrachter. */
export const HOF = [90, 8, -140] as const;
const hof = (x: number, z: number, ry = 0): Lage => [HOF[0] + x, HOF[1], HOF[2] + z, ry];
/** Der Ring fährt hier bei z = -149,9 vorbei und läuft leicht schräg. Der Bahnsteig liegt parallel dazu, der Löffel endet über der Gleismitte. */
const LADE: Lage = [56.5, HOF[1], -146.5, 0.031];
export const LAGE = {
  stollen: hof(0, 0), hof: hof(0, 0), turm: hof(-14.5, 3), siebhaus: hof(-25, 3), verladung: LADE,
  haufen: [56.7, HOF[1], -140.7, 0], kaue: hof(13.6, 6.4, -0.3),
  drahtfenster: [150, 9, -170, 0],
} as const satisfies Record<string, Lage>;
