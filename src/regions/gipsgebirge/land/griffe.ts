import { QUARTERS } from '../../../world/quarters.ts';
import { griff, type Tipp } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import type { Griffe } from '../../contract.ts';

/** Hat der Berg gerade Strom? */
export const strom = (w: World): boolean => w.power.level[QUARTERS.indexOf('Gipsgebirge')]! > 0.5;

/** Wie oft der Schalter seit der Ruhe umgelegt wurde. Führte ihn der Rundgang vor, zählt das hier mit, sonst änderte der erste Tipp eines Kindes nichts. */
export const stellung = (tipps: readonly Tipp[]): number => {
  const erster = tipps.findLastIndex((q) => q.nr === 1);
  return (tipps.at(-1)?.nr ?? 0) + (tipps[erster - 1]?.nr ?? 0);
};

/** Steht der Schalter andersherum als gewohnt? Beim dritten Tipp wackelt der Kontakt, langsam genug für die Augen. */
export function andersrum(tipps: readonly Tipp[], jetzt: number, calm: boolean): boolean {
  const q = tipps.at(-1);
  if (!q) return false;
  const t = jetzt - q.zeit;
  return (stellung(tipps) + (q.nr % 3 || calm || t > 1.8 ? 0 : Math.floor(t / 0.3))) % 2 === 1;
}

export const griffe: Griffe = {
  'ding:bergschalter': {
    // Mit der Ruhe stellt sich auch das Licht zurück. Merkte er sich Tipps länger, bliebe der nächste ohne Wirkung.
    sekunden: 7, weit: 18,
    sagt: (w, { mal }) =>
      !strom(w) ? (mal > 1 ? 'Klack. Immer noch nichts. Aber geklackt hat es schön.' : 'Klack. Nichts. Der Berg hat gerade keinen Strom.')
      : mal > 5 ? 'Klack! Der Berg weiß selbst nicht mehr, ob er an ist.' : mal > 2 ? 'Klack, klack, klack! Der Berg hat einen Wackelkontakt.' : stellung(griff(w, 'ding:bergschalter').tipps) > 1 ? 'Klack! Und wieder zurück.'
      : w.daylight < 0.45 ? 'Klack! Der Berg ist aus. Gleich knipst ihn jemand wieder an.' : 'Klack! Der Berg ist an, mitten am Tag.',
  },
};
