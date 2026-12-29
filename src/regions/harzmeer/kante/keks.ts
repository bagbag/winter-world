import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';

/* Der Keks auf dem Rahmen und die Kantenmaus: Ein Tipp bricht einen Krümel ab, sie holt ihn und bringt dir später einen zurück. Ohne three. */
export const KEKSKRÜMEL = 'ding:keks';
/** Sekunden in einer Runde: Sie kommt, greift zu, geht, kommt mit der Gabe wieder, legt sie hin, sammelt liegengebliebene Krümel ein und geht. */
export const MAUSWEG = { kommt: 1.3, greift: 4.6, geht: 5.7, bringt: 8, legt: 9.6, räumt: 11.3, fort: 11.9, dauer: 13.2 } as const;
/** So viele Krümel gibt der Keks in einer Runde her, und so hoch wird der Turm deiner Gaben. */
export const HÖCHSTENS = 3;
export type Runde = {
  /** Sekunden seit dem ersten Tipp der Runde */ readonly t: number;
  /** Zählt ab 1 */ readonly nr: number;
  /** Wann welcher Krümel abbrach, in Sekunden der Runde */ readonly brüche: readonly number[];
};
const buch = perWorld('kante/keks', () => ({ beginn: -Infinity, nr: 0, brüche: [] as readonly number[] }));

/** Die laufende Runde, sonst null. Sie läuft auch zu Ende, wenn niemand mehr tippt. */
export function runde(w: World): Runde | null {
  const { beginn, nr, brüche } = buch(w), t = w.time - beginn;
  return t < MAUSWEG.dauer ? { t, nr, brüche } : null;
}
/** So viele Krümel hat sie dir schon hingelegt, der jüngste vielleicht noch auf ihrem Kopf. Sie bleiben bis zum Neuladen. */
export const gaben = (w: World): number => Math.min(HÖCHSTENS, buch(w).nr);
/** Ein Tipp auf den Keks: beginnt eine Runde oder bricht in der laufenden noch einen ab. `ab`: Es ist einer abgebrochen. */
export function bricht(w: World): Runde & { readonly ab: boolean } {
  const s = buch(w), alt = runde(w);
  if (!alt) Object.assign(s, { beginn: w.time, nr: s.nr + 1, brüche: [0] });
  // Danach hätte sie keine Zeit mehr, ihn mitzunehmen.
  else if (alt.brüche.length < HÖCHSTENS && alt.t < MAUSWEG.räumt - 0.8) s.brüche = [...alt.brüche, alt.t];
  const neu = runde(w)!;
  return { ...neu, ab: !alt || neu.brüche.length > alt.brüche.length };
}
