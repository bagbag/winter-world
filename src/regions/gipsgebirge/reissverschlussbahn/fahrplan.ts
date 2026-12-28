import { clamp } from '../../../core/math.ts';

/** Abfahrten nach Hakens Tagesplan. Um elf kommt die Suppe mit, um eins ist sie oben am Wetteramt, und der Rückweg zum Wagen braucht auch seine Zeit. Abends steht der Wagen im Tal. */
const ABFAHRT: readonly { readonly um: number; readonly bergauf: boolean }[] = [
  { um: 7, bergauf: true }, { um: 9, bergauf: false }, { um: 11, bergauf: true }, { um: 14, bergauf: false }, { um: 15.8, bergauf: true }, { um: 17.6, bergauf: false },
];
/** Weltstunden für eine Fahrt; bei üblichem Tag etwa Tempo 3 */
export const DAUER = 1.4;
/** Anfahren und Bremsen, Anteil der Fahrt */
const RAMPE = 0.12;
const weich = (t: number): number => {
  const v = 1 / (1 - RAMPE), a = clamp(t), b = Math.min(a, 1 - a), s = b < RAMPE ? (v * b * b) / (2 * RAMPE) : v * (b - RAMPE / 2);
  return a < 0.5 ? s : 1 - s;
};
export type Stand = { /** 0 Tal … 1 Berg */ readonly weg: number; /** Bergauf rechts, bergab links */ readonly seite: 1 | -1; readonly faehrt: boolean; /** 0 fährt … 1 angezogen */ readonly bremse: number };
/** Wo der Wagen zu einer Stunde steht, allein aus der Uhr */
export function stand(hour: number): Stand {
  let last = ABFAHRT[ABFAHRT.length - 1]!, t = 1;
  for (const a of ABFAHRT) if (hour >= a.um) last = a, t = (hour - a.um) / DAUER;
  if (hour < ABFAHRT[0]!.um) t = 1;
  const f = weich(t), faehrt = t < 1;
  return { weg: last.bergauf ? f : 1 - f, seite: last.bergauf ? -1 : 1, faehrt, bremse: faehrt ? 1 - Math.min(1, t / 0.02, (1 - t) / 0.03) : 1 };
}
/** Stunde der nächsten Abfahrt am selben Tag; null heißt Feierabend */
export const abfahrt = (hour: number): number | null => ABFAHRT.find((a) => a.um > hour)?.um ?? null;
/** Letzte Abfahrt des Tages */
export const LETZTE = ABFAHRT[ABFAHRT.length - 1]!.um;
/** Der Spachtelturm läutet zur vollen Stunde, tagsüber. Ausschlag seiner Glocke in rad */
export const glockenschwung = (hour: number, time: number): number => {
  const since = (hour % 1) / 0.2;
  return hour >= 7 && hour < 21.5 && since < 1 ? Math.sin(time * 5) * 0.5 * (1 - since) : 0;
};
/** So lange brennt in der Schutzhütte Licht und Feuer. */
export const HUETTE = [5.5, 22.5] as const;
