import type { Lage } from '../ort.ts';

type V3 = readonly [x: number, y: number, z: number];
/** Strecke in Tischkoordinaten: unten am Ortskern, oben westlich des Wetteramts. Abstand zu dessen Gipfelkreis (20, −205; Radius 9,8) hält auch das Stationsdach. Beide Enden und die Ausweiche sind flach. */
export const PUNKTE: readonly V3[] = [
  [42, 8, -156], [42, 8, -161], [42, 8, -166.8], [40.4, 8.8, -170.4], [36.6, 10.2, -172.2], [31, 11.6, -172.6], [24, 12.8, -172], [15, 13.7, -170], [6, 14.7, -167.6],
  [-2.5, 16, -166], [-10, 18.6, -167.6], [-16.4, 21.9, -171.6], [-19.8, 25.8, -178], [-19.6, 30, -185], [-16.4, 34, -190.8], [-11, 37.2, -193.8],
  [-6, 38.6, -194], [-2, 38.8, -194], [2, 38.8, -194], [5, 38.8, -194],
];
/** Fußweg von der Bahnsteigtreppe der Bergstation zum Treppenfuß des Wetteramts, 17 lang, 20° steil */
export const AMTSWEG: readonly V3[] = [[8.6, 38.8, -189.4], [13.5, 40.6, -190.2], [18.5, 43.2, -192.8], [21.9, 45, -195.9]];
/** Oberkante der Bahnsteige über der Trasse, zugleich Wagenboden */
export const STEIG = 1.36;

const PLATZ_Y = 8, [tx, ty, tz] = PUNKTE[0]!, [bx, by, bz] = PUNKTE[PUNKTE.length - 1]!;
export const LAGE = {
  talstation: [tx, ty, tz, 0], bergstation: [bx, by, bz, -Math.PI / 2], werkstatt: [tx - 11, ty, tz - 2, 0.35], huette: [-40, 26, -180, 0.3],
  stuckbogen: [36, PLATZ_Y, -142, 0], quirlbrunnen: [30, PLATZ_Y, -130, 0], spachtelturm: [20.5, PLATZ_Y, -134, 0.35], sackladen: [40, PLATZ_Y, -132, -0.5],
  // Die Rutsche läuft zum Brunnen aus, nicht zur Landstraße; dort fällt das Gelände schon ab.
  klecks: [18.4, PLATZ_Y, -125.4, 1.35],
} as const satisfies Record<string, Lage>;
/** Laternen am Platz */
export const LEUCHTEN: readonly (readonly [x: number, z: number])[] = [[25.4, -127], [35.5, -126], [32, -138], [25.5, -139]];
