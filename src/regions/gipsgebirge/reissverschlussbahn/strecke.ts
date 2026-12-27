import { reissverschluss, type Trasse } from './trasse.ts';
import type { V3 } from './kit.ts';

/** Vorschlag für die Strecke in Tischkoordinaten: unten am Ortskern, oben westlich des Wetteramts. Abstand zu dessen Gipfelkreis (20, −205; Radius 9,8) hält auch das Stationsdach. Beide Enden und die Ausweiche sind flach. */
export const PUNKTE: readonly V3[] = [
  [42, 8, -156], [42, 8, -161], [42, 8, -166.8], [40.4, 8.8, -170.4], [36.6, 10.2, -172.2], [31, 11.6, -172.6], [24, 12.8, -172], [15, 13.7, -170], [6, 14.7, -167.6],
  [-2.5, 16, -166], [-10, 18.6, -167.6], [-16.4, 21.9, -171.6], [-19.8, 25.8, -178], [-19.6, 30, -185], [-16.4, 34, -190.8], [-11, 37.2, -193.8],
  [-6, 38.6, -194], [-2, 38.8, -194], [2, 38.8, -194], [5, 38.8, -194],
];
export const AUSWEICHE: readonly [number, number] = [24, 52];
export const strecke = (boden?: (x: number, z: number) => number): Trasse => reissverschluss({ points: PUNKTE, ausweiche: AUSWEICHE, ...(boden ? { boden } : {}) });
/** Fußweg von der Bahnsteigtreppe der Bergstation zum Treppenfuß des Wetteramts, 17 lang, 20° steil */
export const AMTSWEG: readonly V3[] = [[8.6, 38.8, -189.4], [13.5, 40.6, -190.2], [18.5, 43.2, -192.8], [21.9, 45, -195.9]];
/** Halt des Schiebers an Tal- und Bergstation, von beiden Enden gemessen. Dort stehen alle Abteile am Bahnsteig. */
export const HALT = { tal: 10.2, vorBerg: 1.6 } as const;
