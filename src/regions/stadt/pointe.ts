import type { Tipp } from '../../sim/griffe.ts';

/**
 * Bei manchen Griffen kommt die Pointe mit jedem dritten Tipp und braucht `dauer` Sekunden; solange läuft sie allein.
 * Läuft sie gerade? `tipps` schließt den jüngsten ein, der zählt nicht mit.
 */
export function pointeLäuft(tipps: readonly Tipp[], dauer: number): boolean {
  let ab = -Infinity;
  const jetzt = tipps.at(-1)?.zeit ?? 0;
  for (const q of tipps.slice(0, -1)) if (q.nr % 3 === 0 && q.zeit - ab >= dauer) ab = q.zeit;
  return jetzt - ab < dauer;
}
