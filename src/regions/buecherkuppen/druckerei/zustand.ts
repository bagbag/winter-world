import { perWorld } from '../../../core/per-world.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import { ANRUF, LAEUTEN } from './masse.ts';

/** Was die Leute in der Druckerei bewegen. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const druckerei = perWorld('buecherkuppen/druckerei', () => ({
  /** So viele arbeiten gerade in Halle und Redaktion; dann brennt Licht. */ arbeiten: 0,
  /** Der Hebel an der Presse ist umgelegt. */ druckt: false,
  /** Zeitpunkte: Klappe am Briefkasten, Ruf mit der Botenglocke */ klappe: -Infinity, ruf: -Infinity,
}));
/** Das wievielte Klingeln läuft, mit Bruchteil; alle zwei Sekunden eines. 0: Das Telefon schweigt. */
export const klingeln = (w: World): number => {
  const n = ((w.hour - ANRUF) * DAY_SECONDS) / 24 / 2;
  return n > 0 && n < LAEUTEN ? n : 0;
};
