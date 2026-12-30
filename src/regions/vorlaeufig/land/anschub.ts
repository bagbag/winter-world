import { clamp, lerp, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';
import { kreis, radiert } from './lage.ts';

/* Was ein Tipp am großen Zirkel in Gang setzt. Ohne three. */

/** Seit wann der Zirkel auf einen Tipp hin dreht, wie viel vom Kreis da stand, und was unten war */
type Runde = { readonly um: number; readonly teil: number; readonly gummi: number };
const buch = perWorld('vorlaeufig/land/zirkel', (): { runde: Runde | null } => ({ runde: null }));
/** Sekunden für einen ganzen Kreis, für den Anlauf dazu, zum Umschwenken und zum Bewundern */
const KREIS = 6, ANLAUF = 1.2, SCHWENK = 0.45, STAUNT = 1;
export type Zirkelstand = { /** Anteil des Kreises, der steht */ readonly teil: number; /** 0 Mine unten … 1 Radiergummi unten */ readonly radiert: number };
/** Wie der Zirkel gerade steht, für Bild, Kamera und „Gerade jetzt“. Er zieht den Kreis fertig oder radiert ihn weg und kehrt dann dorthin zurück, wo er nach der Uhr hingehört. */
export function zirkelstand(w: World): Zirkelstand {
  const plan = { teil: kreis(w.hour), radiert: radiert(w.hour) }, { runde: r } = buch(w), t = r ? w.time - r.um : Infinity;
  if (!r) return plan;
  const ziel = r.teil < 0.5 ? 1 : 0, hin = ANLAUF + KREIS * Math.abs(ziel - r.teil), auf = Math.abs(r.gummi - (1 - ziel)) * SCHWENK, da = auf + hin, los = da + STAUNT, heim = los + hin;
  if (t >= heim + SCHWENK) return plan;
  return {
    teil: t < los ? lerp(r.teil, ziel, smooth(auf, da, t)) : lerp(ziel, plan.teil, smooth(los, heim, t)),
    radiert: t < los ? lerp(lerp(r.gummi, 1 - ziel, clamp(t / SCHWENK)), ziel, smooth(los - SCHWENK, los, t)) : lerp(ziel, plan.radiert, smooth(heim, heim + SCHWENK, t)),
  };
}
/** Dreht er schon auf einen Tipp? */
const dreht = (w: World): boolean => { const r = buch(w).runde; return r !== null && w.time - r.um < 2 * (ANLAUF + KREIS * Math.max(r.teil, 1 - r.teil)) + STAUNT + 2 * SCHWENK; };
export function dreh(w: World): void {
  const jetzt = zirkelstand(w);
  if (!dreht(w)) buch(w).runde = { um: w.time, teil: jetzt.teil, gummi: jetzt.radiert };
}
/** Was er auf diesen Tipp hin tut. Dreht er noch vom vorigen, hüpft er nur. */
export const zirkelt = (w: World): 'zieht' | 'radiert' | 'hüpft' => { const r = buch(w).runde; return r?.um !== w.time ? 'hüpft' : r.teil < 0.5 ? 'zieht' : 'radiert'; };
