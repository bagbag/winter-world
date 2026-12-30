import { lerp, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import { griff } from '../../../sim/griffe.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import type { Faltung } from './flieger.ts';
import { SCHULGLOCKE, SPANNEN } from './masse.ts';

export type Dach = 'druckerei' | 'bibliothek' | 'schule' | 'mühle';
/** Was die Kinder an Rampe, Wippe und Schaukel bewegen. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const bibliothek = perWorld('buecherkuppen/bibliothek', () => ({
  /** Letzter Start: laufende Nummer (0: noch keiner), Zeitpunkt des Auslösens, Faltung und wo er landet */
  nummer: 0, start: -Infinity, art: 'pfeil' as Faltung, dach: 'druckerei' as Dach,
  /** Die Folge führt die Rampe: Niemand sonst startet, und den Flieger in der Luft zeichnet sie. */ film: false,
  /** −1 links unten … 1 rechts unten */ wippe: 1,
  /** Ausschlag in rad, `null`: Niemand sitzt darauf. */ schaukel: null as number | null,
}));

/** Reihenfolge der Starts: Faltung und das Dach, auf dem sie landet */
export const FLUEGE = [{ art: 'pfeil', dach: 'druckerei' }, { art: 'segler', dach: 'bibliothek' }, { art: 'gleiter', dach: 'mühle' }, { art: 'brief', dach: 'schule' }] as const satisfies readonly { readonly art: Faltung; readonly dach: Dach }[];
/** Nummer des Flugs, der als Nächstes startet, in `FLUEGE` */
export const naechster = (w: World): number => bibliothek(w).nummer % FLUEGE.length;
/** Ist der Schlitten nach dem letzten Start wieder oben, und darf man? */
export const bereit = (w: World): boolean => !bibliothek(w).film && w.time - bibliothek(w).start > SPANNEN[1] + 0.5;
/** Löst das Katapult aus. Nur wenn es `bereit` ist, sonst springt der Schlitten. */
export function starte(w: World): void {
  const z = bibliothek(w);
  Object.assign(z, { ...FLUEGE[naechster(w)], nummer: z.nummer + 1, start: w.time });
}

/** Unterricht beginnt um 8 und endet um 13 Uhr. Sekunden seit dem Läuten, acht lang; danach und davor −1 */
const seit = (w: World): number => {
  for (const h of w.dayRate > 0 ? [8, 13] : []) {
    const s = ((w.hour - h) * DAY_SECONDS) / 24 / w.dayRate;
    if (s > 0 && s < 8) return s;
  }
  return -1;
};
export const laeutet = (w: World): boolean => seit(w) > 0;
/** Ausschlag der Schulglocke in rad. Sie läutet nach dem Stundenplan und bei jedem Tipp, `ruhig` dann nur wenig. */
export const schulglocke = (w: World, ruhig = false): number => {
  const s = seit(w), { seit: t, schwung } = griff(w, SCHULGLOCKE), plan = s < 0 ? 0 : 0.55 * smooth(0, 0.6, s) * (1 - smooth(5, 8, s)) * Math.sin(s * 5.2);
  return schwung ? lerp(plan, (ruhig ? 0.4 : 1.1) * Math.sin(t * 5.2), schwung) : plan;
};
