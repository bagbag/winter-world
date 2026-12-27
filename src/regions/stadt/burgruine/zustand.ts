import { clamp, damp, smooth } from '../../../core/math.ts';

/** Alles, woran die bewegten Teile hängen */
export type Stand = {
  readonly zeit: number; readonly stunde: number; readonly tag: number;
  /** Fensterladen der Turmkammer: 0 offen … 1 zu */
  readonly laden: number;
  /** Licht in der Kammer */
  readonly licht: boolean;
};
export const RUHE: Stand = { zeit: 0, stunde: 12, tag: 1, laden: 0, licht: false };

/** Näher als so, und der Laden geht zu. */
const SCHEU = 17;
/** Wer immer dort wohnt, ist abends da und schläft von halb zwei bis kurz vor fünf. */
export const wach = (stunde: number, tageslicht: number): boolean => tageslicht < 0.45 && (stunde > 12 || stunde < 1.5 || stunde > 4.8);
export function folge(s: Stand, jetzt: { zeit: number; stunde: number; tag: number; tageslicht: number }, abstand: number, dt: number): Stand {
  const laden = clamp(damp(s.laden, abstand < SCHEU ? 1 : 0, abstand < SCHEU ? 5 : 0.8, dt), 0, 1);
  // Das Licht geht aus, kurz bevor der Laden ganz zu ist.
  return { zeit: jetzt.zeit, stunde: jetzt.stunde, tag: jetzt.tag, laden, licht: wach(jetzt.stunde, jetzt.tageslicht) && laden < 0.85 };
}
/** Lagen auf dem Holzstoß, 0…2: Über den Tag wird er kleiner, vor Sonnenaufgang ist er wieder voll. */
export const vorrat = (stunde: number): number => (((stunde + 19) % 24) < 9 ? 2 : ((stunde + 19) % 24) < 17 ? 1 : 0);
/** Welche Wäsche hängt: jeden Tag eine andere, nachts keine */
export const waesche = (tag: number, stunde: number): number => (stunde > 8.5 && stunde < 17.5 ? ((tag % 3) + 3) % 3 : -1);
export const flackern = (t: number, k: number): number => 1 + 0.13 * Math.sin(t * 7.3 + k * 2.1) + 0.09 * Math.sin(t * 12.7 + k * 4.4) + 0.05 * smooth(0.6, 1, Math.sin(t * 3.1 + k));
