import { smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';

/*
 * Der Turmladen auf einen Tipp hin: Er knallt zu, dann geht er einen Spalt auf, und jemand schaut nach.
 * Wer dort wohnt, bleibt offen: Man sieht einen Großen mit Schal bis unter die Nase, einen Kleinen mit Mütze und einen Fäustling.
 */
/** Sekunden ab dem letzten Tipp: Der Spalt geht auf, der Laden knallt wieder zu, danach gilt wieder, wie nah jemand ist. */
export const SPALT = 0.8, ZU = 4.4, FREI = 6;
/** Er zählt etwas länger mit, als er spielt. */
export const LADEN_MERKT = 9;
/** Näher als so, und der Laden ist auch ohne Tipp zu. */
export const SCHEU = 17;
/** Wer auf den wievielten Tipp herausschaut */
export const wer = (nr: number): 'einer' | 'zwei' | 'schild' => (['einer', 'zwei', 'schild'] as const)[(nr - 1) % 3]!;

/** `seit`: Sekunden seit dem letzten Tipp, in Ruhe unendlich */
export type Besuch = { readonly seit: number; readonly nr: number };
export const RUHIG: Besuch = { seit: Infinity, nr: 0 };
export const besuch = (tipps: readonly Tipp[], t: number): Besuch => { const q = tipps.at(-1); return q ? { seit: t - q.zeit, nr: q.nr } : RUHIG; };
/** Wohin der Laden will, 0 offen … 1 zu, und wie eilig er es hat. null: Der Besuch ist vorbei. */
export function will({ seit, nr }: Besuch): { readonly laden: number; readonly eile: number } | null {
  if (seit >= FREI) return null;
  return seit < SPALT || seit > ZU ? { laden: 1, eile: 22 } : { laden: { einer: 0.5, zwei: 0.42, schild: 0.36 }[wer(nr)], eile: 6 };
}
/** Wie weit sich jemand herauswagt, 0…1 */
export const heraus = ({ seit }: Besuch, ab = 0): number => smooth(SPALT + 0.15 + ab, SPALT + 0.5 + ab, seit) * (1 - smooth(ZU - 0.35, ZU - 0.1, seit));
