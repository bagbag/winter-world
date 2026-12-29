import { clamp } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';

/*
 * Der Brunnen antwortet spät: Der Schneeball fällt drei Sekunden, dann platscht es. Der Eimer saust mit hinunter und kommt wieder herauf,
 * beim zweiten Mal schauen zwei Froschaugen heraus, beim dritten sitzt der Frosch darin und trägt den Schneeball als Mütze.
 * Alles folgt allein aus den Tipps und der Weltzeit, Bild und Ton rechnen also dasselbe.
 */
/** Sekunden ab dem Tipp: über den Rand, unten angekommen */
export const HINEIN = 0.45, PLATSCH = 3.4;
/** So lange braucht der Eimer herauf, so lange sitzt der Frosch da, und so lange dauert sein Sprung zurück. */
export const HERAUF = 1.4, SITZT = 3.2, SPRUNG = 0.5;
/** Erst Fall, dann Frosch, dann Zeit für den nächsten Tipp: So lange zählt der Brunnen mit. */
export const MERKT = 14;
/** Was auf den wievielten Tipp folgt: Echo, Augen, Frosch mit Mütze und wieder von vorn */
export const antwort = (nr: number): 'echo' | 'augen' | 'frosch' => (['echo', 'augen', 'frosch'] as const)[(nr - 1) % 3]!;
/** Wann er quakt, ab da, wo der Eimer oben ist */
export const QUAKT = [0.35, 0.95, 2] as const;

export type Brunnen = {
  /** Der Eimer: 0 auf dem Rand … 1 unten */ readonly tief: number;
  /** Sekunden, seit der letzte Ball unten ankam, und der wievielte er war */ readonly platsch: number; readonly nr: number;
  /** Sekunden, seit der Eimer damit oben ist; negativ: noch unterwegs */ readonly oben: number;
  /** Sekunden seit dem Absprung des Froschs, vorher negativ */ readonly springt: number;
};
/** Stand zur Zeit `t`. `tipps` stehen der Reihe nach, wie `griff` sie liefert. */
export function brunnen(tipps: readonly Tipp[], t: number): Brunnen {
  let tief = 0, bis = -Infinity;
  for (const { zeit } of tipps) {
    const ab = zeit + HINEIN, an = zeit + PLATSCH;
    if (ab >= t) break;
    // Zwischen zwei Bällen kommt der Eimer ein Stück herauf.
    if (ab > bis) tief = clamp(tief - (ab - bis) / HERAUF);
    tief = clamp(tief + (Math.min(t, an) - Math.max(ab, bis)) / (PLATSCH - HINEIN));
    bis = an;
    if (an >= t) break;
  }
  if (t > bis) tief = clamp(tief - (t - bis) / HERAUF);
  const letzter = tipps.findLast((q) => q.zeit + PLATSCH <= t);
  if (!letzter) return { tief, platsch: -1, nr: 0, oben: -1, springt: -1 };
  const oben = t - letzter.zeit - PLATSCH - HERAUF, sprung = t - oben + SITZT;
  // Kommt der nächste Ball vor seinem Sprung, fährt der Frosch mit hinunter.
  const mit = tipps.some((q) => q.nr > letzter.nr && q.zeit + HINEIN < sprung);
  return { tief, platsch: t - letzter.zeit - PLATSCH, nr: letzter.nr, oben, springt: mit ? -1 : t - sprung };
}
