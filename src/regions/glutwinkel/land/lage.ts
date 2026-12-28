/** Was zwischen den Arealen des Glutwinkels steht. Reine Zahlen: Plan und Aufbau lesen beide hier. */
import type { XZ } from '../../../core/path.ts';

type Fuss = { readonly x: number; readonly z: number; readonly ry: number };

/* ---------------------------------------------------------------- Halt */
/** Zwei niedrige Steige nördlich des Rings. Dazwischen bleibt der Übergang samt Schranke und Andreaskreuz frei. Reisende warten 2,7 und steigen 1,7 neben der Gleismitte ein (sim/travel.ts). */
export type Steig = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; /** Ende mit der Rampe zum Übergang */ readonly ramp: 'x0' | 'x1' };
export const STEIG_Y = 0.3, RAMPE = 1.1;
export const STEIGE: readonly Steig[] = [
  { x0: 272.8, x1: 282.05, z0: -143.05, z1: -140.4, ramp: 'x1' },
  { x0: 286.6, x1: 297.6, z0: -143.05, z1: -140.65, ramp: 'x0' },
];
export const WARTETOPF: Fuss = { x: 276.2, z: -142.05, ry: 0 };
export const BANK: Fuss = { x: 292.6, z: -142.4, ry: 0 };

/* ------------------------------------------------------ Geschirrhausen */
/** Wohnhäuser südlich des Rings. Tür nach +z. */
export const TEEKANNE = { x: 275.5, z: -132.4, ry: 0.42, w: 4.4, d: 4.4 } as const;
export const TASSE = { x: 293.2, z: -121.5, ry: -0.5, w: 4.4, d: 4.4 } as const;
export const TOPF = { x: 293.8, z: -129.6, ry: -0.5, w: 4.4, d: 4.4 } as const;

/** Glocke über einem blühenden Kirschbaum */
export const GLOCKE = { x: 268, z: -121.5, ry: 0, r: 5.9, top: 11.6 } as const;

/** Warmleitung aus Trinkhalmen: kommt unter dem Gleis hervor, heizt zwei Häuser und die Glocke. Man geht darunter hindurch. */
export const ROHR_Y = 2.9;
export const LEITUNG: readonly XZ[] = [[289, -134.2], [289, -121.5], [274.9, -121.5]];
/** Gabeln, in denen sie liegt; `ry` 0 heißt: das Rohr läuft in x */
export const GABELN: readonly Fuss[] = [{ x: 289, z: -132.6, ry: Math.PI / 2 }, { x: 289, z: -127, ry: Math.PI / 2 }, { x: 286.9, z: -121.5, ry: 0 }, { x: 277.6, z: -121.5, ry: 0 }];

/* --------------------------------------------------------------- Wege */
/** Laternen an den Aschewegen; `ry` dreht den Arm über den Weg. */
export const LATERNEN: readonly Fuss[] = [
  { x: 286, z: -147.8, ry: Math.PI }, { x: 281.7, z: -128, ry: 0.2 }, { x: 303.2, z: -112.4, ry: -Math.PI / 2 },
  { x: 267, z: -107.2, ry: Math.PI / 2 }, { x: 330.9, z: -163.2, ry: -0.7 }, { x: 339, z: -175.5, ry: Math.PI },
];
export const WEGWEISER: Fuss = { x: 279.2, z: -118.6, ry: 0 };
export const STREUKISTE: Fuss = { x: 284.2, z: -115.4, ry: -0.35 };
