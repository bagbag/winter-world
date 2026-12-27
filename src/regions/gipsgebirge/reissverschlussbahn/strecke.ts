import { PUNKTE } from './masse.ts';
import { reissverschluss, type Trasse } from './trasse.ts';

export const AUSWEICHE: readonly [number, number] = [24, 52];
export const strecke = (boden?: (x: number, z: number) => number): Trasse => reissverschluss({ points: PUNKTE, ausweiche: AUSWEICHE, ...(boden ? { boden } : {}) });
/** Halt des Schiebers an Tal- und Bergstation, von beiden Enden gemessen. Dort stehen alle Abteile am Bahnsteig. */
export const HALT = { tal: 10.2, vorBerg: 1.6 } as const;
