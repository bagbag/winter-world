import { smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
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

/** Unterricht beginnt um 8 und endet um 13 Uhr. Sekunden seit dem Läuten, acht lang; danach und davor −1 */
const seit = (w: World): number => {
  for (const h of w.dayRate > 0 ? [8, 13] : []) {
    const s = ((w.hour - h) * DAY_SECONDS) / 24 / w.dayRate;
    if (s > 0 && s < 8) return s;
  }
  return -1;
};
export const laeutet = (w: World): boolean => seit(w) > 0;
/** Ausschlag der Schulglocke in rad */
export const schulglocke = (w: World): number => {
  const s = seit(w);
  return s < 0 ? 0 : 0.55 * smooth(0, 0.6, s) * (1 - smooth(5, 8, s)) * Math.sin(s * 5.2);
};
