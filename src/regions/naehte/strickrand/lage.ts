/** Der Strickrand zwischen Wollweiden und Streichholzwald. Reine Zahlen in Tischkoordinaten: Plan, Wald und Aufbau lesen dieselben. */
import type { Bounds } from '../../../world/table/regions.ts';

export type Fuss = { readonly x: number; readonly z: number; readonly ry: number };
/** Hier wird weitergestrickt. Die Zunge wächst vom Saum nach Norden in den Schnee. */
export const ZUNGE = { x0: -283, x1: -259, z: 88.4, spalten: 20, reihen: 10, hoch: 1.05 } as const;
/** Diese Reihen bleiben immer liegen. Was darüber ist, strickt der Tag und nimmt die Nacht. */
export const BLEIBT = 4;
/** Freie Fläche für Nadeln, Schlitten und Knäuel */
export const STRICKPLATZ: Bounds = { x0: -309, x1: -245, z0: 64, z1: 92 };
/** So weit steht die tragende Nadel links und rechts über die Zunge */
export const ÜBER = 3.2;
export const KNÄUEL = { x: -249.6, z: 79.4, r: 3.5 } as const;
export const LATERNE: Fuss = { x: -254.2, z: 90.2, ry: 0.3 };
/** Tagsüber grast das Schaf hier, nachts steht es am Faden. */
export const SCHAF = { tags: [-254, 97.5], nachts: [-257.6, 91] } as const;
export const TAFELN: readonly (Fuss & { readonly text: string })[] = [
  { x: -243.4, z: 82.6, ry: 0.35, text: 'Hier wird noch gestrickt.' }, { x: -249.4, z: 91.4, ry: 0.15, text: 'Wer ribbelt hier nachts auf?' },
];
/** Mitte des Schlittens zur Spitze der zweiten Nadel, die er trägt */
export const SCHLITTEN = { dx: -17.5, dz: -5.4, hoch: 3.1 } as const;
