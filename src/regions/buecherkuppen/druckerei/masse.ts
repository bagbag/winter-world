import { BODEN, type Stand } from '../ort.ts';

/** Lupe ruft jede Nacht an: Stunde des ersten Läutens, Zahl der Doppeltöne von je zwei Sekunden. */
export const ANRUF = 3 + 40 / 60, LAEUTEN = 3;
/** Mitte der Halle. Sechs Einheiten weiter westlich stünde die Redaktion im Papierlager der Mühle. */
export const STAND: Stand = { x: -224, y: BODEN, z: -165, ry: 0 };
