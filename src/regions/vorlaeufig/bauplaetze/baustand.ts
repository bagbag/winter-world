import { clamp, lerp } from '../../../core/math.ts';
import { WORK, bautag } from '../kalender.ts';
import { HALT } from './ablauf.ts';
import { HAEUSER } from './lage.ts';

export { WORK };

/**
 * Wie weit die acht Häuser sind, allein aus Tag und Stunde. Deshalb stimmt der Stand auch nach einem Zeitsprung.
 * Drei Arbeitstage je Haus, jeder endet an einem Haltepunkt: Gerippe, Pappe mit offener Wand, fertig.
 * Kaum sind alle acht fertig, nimmt der Wind nach Feierabend eines mit, und es wird neu gebaut. Schreibt später G6 den Stand,
 * tritt dessen Zustand an die Stelle dieser Funktion.
 */
export type Baustand = {
  /** Fortschritt je Haus, 0…1 */
  readonly bau: readonly number[];
  /** Hier wird gebaut, und dort stand der Kran davor */
  readonly hier: number; readonly vorher: number;
  /** Weg des Krans vom alten zum neuen Platz, 0…1 */
  readonly fahrt: number;
  /** 0…1, solange der Wind das Haus `hier` davonträgt */
  readonly wind: number;
};
const DAYS = [0, HALT.gerippe, HALT.pappe, HALT.fertig] as const, N = HAEUSER.length;
/** Der nächste Bautag zählt ab dem Feierabend davor. Dann kommt auch der Wind und braucht GUST Stunden. */
export const EVE = 16.5;
const GUST = 0.4;

/** Der wievielte Bau an welchem Platz: erst der Reihe nach, danach quer durch die Allee */
export const site = (n: number): number => (n < N ? Math.max(0, n) : ((n - N) * 3 + 2) % N);
export function baustand(day: number, hour: number): Baustand {
  // `h` läuft von EVE bis EVE + 24, der Morgen hat also die Stunden ab 24.
  const t = day * 24 + hour - EVE, today = Math.floor(t / 24), h = t - today * 24 + EVE, start = 24 + WORK.from;
  const { n, phase } = bautag(today + 1), hier = site(n);
  const wind = n >= N && phase === 0 ? clamp((h - EVE) / GUST) : 1;
  const now = wind < 1 ? 1 : lerp(DAYS[phase]!, DAYS[phase + 1]!, clamp((h - start) / (WORK.to - WORK.from)));
  return {
    bau: HAEUSER.map((_, i) => (i === hier ? now : n >= N || i < n ? 1 : 0)),
    hier, vorher: site(n - 1), fahrt: phase === 0 ? clamp(h - start) : 1, wind: wind < 1 ? wind : 0,
  };
}
/** Uhrzeit, zu der der Bau in dieser Phase den Stand `bau` erreicht */
export const stunde = (phase: 0 | 1 | 2, bau: number): number => lerp(WORK.from, WORK.to, clamp((bau - DAYS[phase]) / (DAYS[phase + 1]! - DAYS[phase])));
