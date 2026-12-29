import { clamp, damp } from '../../../core/math.ts';
import { FREI, RUHIG, SCHEU, will, type Besuch } from './laden.ts';

/** Alles, woran die bewegten Teile hängen */
export type Stand = {
  readonly zeit: number; readonly stunde: number; readonly tag: number;
  /** Fensterladen der Turmkammer: 0 offen … 1 zu */
  readonly laden: number;
  /** Was auf einen Tipp hin herausschaut */
  readonly besuch: Besuch;
  /** Licht in der Kammer */
  readonly licht: boolean;
  /** Weniger Bewegung gewünscht */
  readonly ruhig: boolean;
};
export const RUHE: Stand = { zeit: 0, stunde: 12, tag: 1, laden: 0, besuch: RUHIG, licht: false, ruhig: false };

/** Wer immer dort wohnt, ist abends da und schläft von halb zwei bis kurz vor fünf. */
export const wach = (stunde: number, tageslicht: number): boolean => tageslicht < 0.45 && (stunde > 12 || stunde < 1.5 || stunde > 4.8);
export function folge(s: Stand, jetzt: { zeit: number; stunde: number; tag: number; tageslicht: number; ruhig: boolean; besuch: Besuch }, abstand: number, dt: number): Stand {
  const { besuch } = jetzt, { laden: ziel, eile } = will(besuch) ?? (abstand < SCHEU ? { laden: 1, eile: 5 } : { laden: 0, eile: 0.8 });
  const laden = clamp(damp(s.laden, ziel, eile, dt));
  // Das Licht geht aus, kurz bevor der Laden ganz zu ist. Wer durch den Spalt schaut, steht selbst im Dunkeln.
  return { zeit: jetzt.zeit, stunde: jetzt.stunde, tag: jetzt.tag, laden, besuch, ruhig: jetzt.ruhig, licht: wach(jetzt.stunde, jetzt.tageslicht) && laden < 0.85 && besuch.seit >= FREI };
}
/** Lagen auf dem Holzstoß, 0…2: Über den Tag wird er kleiner, vor Sonnenaufgang ist er wieder voll. */
export const vorrat = (stunde: number): number => (((stunde + 19) % 24) < 9 ? 2 : ((stunde + 19) % 24) < 17 ? 1 : 0);
/** Welche Wäsche hängt: jeden Tag eine andere, nachts keine */
export const waesche = (tag: number, stunde: number): number => (stunde > 8.5 && stunde < 17.5 ? ((tag % 3) + 3) % 3 : -1);
/** Wie hoch eine Flamme gerade steht, um 1. Langsam genug zum Hineinsehen, jede Stelle `k` für sich; `ruhig` atmet sie nur. */
export const züngeln = (t: number, k: number, ruhig: boolean): number =>
  ruhig ? 1 + 0.04 * Math.sin(t * 0.9 + k * 2.1) : 1 + 0.13 * Math.sin(t * 2.7 + k * 2.1) + 0.07 * Math.sin(t * 4.6 + k * 4.4);
/** Schein des Feuers auf Gesichtern und Mauern: Er schwankt viel weniger als die Flammen, sonst flackert der ganze Hof. */
export const schein = (t: number, ruhig: boolean): number => 1 + (züngeln(t, 1, ruhig) - 1) * 0.35;
