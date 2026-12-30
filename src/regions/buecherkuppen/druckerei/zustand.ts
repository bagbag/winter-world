import { perWorld } from '../../../core/per-world.ts';
import { griff } from '../../../sim/griffe.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import { ANRUF, DRUCKPRESSE, LAEUTEN } from './masse.ts';

/** Was die Leute in der Druckerei bewegen. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const druckerei = perWorld('buecherkuppen/druckerei', () => ({
  /** So viele arbeiten gerade in Halle und Redaktion; dann brennt Licht. */ arbeiten: 0,
  /** Der Hebel an der Presse ist umgelegt. */ druckt: false,
  /** Zeitpunkte: Klappe am Briefkasten, Ruf mit der Botenglocke */ klappe: -Infinity, ruf: -Infinity,
}));
/** Zeitungen je Sekunde. Angetippt läuft die Presse auch ohne Drucker und dann doppelt so schnell, `ruhig` nur wie sonst. */
const TEMPO = 0.8;
export const presse = (w: World, ruhig = false): number => { const { schwung } = griff(w, DRUCKPRESSE), v = druckerei(w).druckt ? TEMPO : 0; return v + ((ruhig ? 1 : 2) * TEMPO - v) * schwung; };
/** Ob in der Halle Licht brennt */
export const wach = (w: World): boolean => druckerei(w).arbeiten > 0 || griff(w, DRUCKPRESSE).schwung > 0;
/** Das wievielte Klingeln läuft, mit Bruchteil; alle zwei Sekunden eines. 0: Das Telefon schweigt. */
export const klingeln = (w: World): number => {
  const n = ((w.hour - ANRUF) * DAY_SECONDS) / 24 / 2;
  return n > 0 && n < LAEUTEN ? n : 0;
};
