export { HALT } from './masse.ts';
import { AUSWEICHE, PUNKTE } from './masse.ts';
import { reissverschluss, type Trasse } from './trasse.ts';

export const strecke = (boden?: (x: number, z: number) => number): Trasse => reissverschluss({ points: PUNKTE, ausweiche: AUSWEICHE, ...(boden ? { boden } : {}) });
