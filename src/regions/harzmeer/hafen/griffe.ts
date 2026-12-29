import type { Griffe } from '../../contract.ts';
import { SEKUNDEN, WUERFEL, wurf, type Zahl } from './wuerfel.ts';

const GEWORFEN: Readonly<Record<Zahl, string>> = {
  1: 'Eine Eins! Eine einzige Möwe fliegt auf und ist sehr stolz.',
  2: 'Eine Zwei! Zwei Möwen fliegen sie nach.',
  3: 'Eine Drei! Drei Möwen stellen sich in der Luft schräg auf.',
  4: 'Eine Vier! Vier Möwen, in jeder Ecke eine.',
  5: 'Eine Fünf! Fünf Möwen, und eine muss in die Mitte.',
  6: 'Eine Sechs! Alle Möwen fliegen auf, und ein Boot tutet.',
};
export const griffe: Griffe = { [WUERFEL]: { sekunden: SEKUNDEN, weit: 14, sagt: (w) => GEWORFEN[wurf(w)!.zahl] } };
