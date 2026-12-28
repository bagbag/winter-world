import { perWorld } from '../../../core/per-world.ts';

/** Was die Leute in der Druckerei bewegen. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const druckerei = perWorld('buecherkuppen/druckerei', () => ({
  /** So viele arbeiten gerade in Halle und Redaktion; dann brennt Licht. */ arbeiten: 0,
  /** Der Hebel an der Presse ist umgelegt. */ druckt: false,
  /** Zeitpunkte: Klappe am Briefkasten, Ruf mit der Botenglocke */ klappe: -Infinity, ruf: -Infinity,
}));
