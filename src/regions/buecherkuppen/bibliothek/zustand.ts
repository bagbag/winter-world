import { perWorld } from '../../../core/per-world.ts';
import type { Faltung } from './flieger.ts';

export type Dach = 'druckerei' | 'bibliothek' | 'schule' | 'mühle';
/** Was die Kinder an Rampe, Wippe und Schaukel bewegen. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const bibliothek = perWorld('buecherkuppen/bibliothek', () => ({
  /** Was auf dem Schlitten liegt */ geladen: null as Faltung | null,
  /** Letzter Start: laufende Nummer (0: noch keiner), Zeitpunkt des Auslösens, Faltung und wo er landet */
  nummer: 0, start: -Infinity, art: 'pfeil' as Faltung, dach: 'druckerei' as Dach,
  /** −1 links unten … 1 rechts unten */ wippe: 1,
  /** Ausschlag in rad, `null`: Niemand sitzt darauf. */ schaukel: null as number | null,
}));
