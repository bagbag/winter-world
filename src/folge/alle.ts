import { eiligsNacht } from './eilig.ts';
import { papierflieger } from './flieger.ts';
import { hatschi } from './hatschi.ts';
import { stopptanz } from './stopp.ts';
import type { Folge } from './typen.ts';

/** Alle fertigen Folgen, in der Reihenfolge der Auswahl. Was hier steht, kann der Zuschauer sehen. */
export const FOLGEN: readonly Folge[] = [eiligsNacht, hatschi, papierflieger, stopptanz];
