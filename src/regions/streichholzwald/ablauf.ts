import type { XZ } from '../../core/path.ts';
import type { Person, Pose } from '../../sim/people.ts';
import type { Acting, OfferId, Script } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';

/** Bausteine für die Abläufe der Region. Nur Typen aus der Simulation, die diese Dateien selbst lädt. */

/** Arbeitsplatz: kommt nur, wer ihn im Tagesplan hat, und bleibt bis zum nächsten Schritt. */
export const ARBEIT = { stay: [900, 900], appeal: () => 0 } as const;
/** Tut etwas `sec` Sekunden lang, hört aber auf, sobald es Zeit ist zu gehen. */
export function* tut(p: Person, a: Acting, sec: number, note: string, pose: Pose, face?: XZ): Script {
  for (const end = a.world.time + sec; a.world.time < end && !a.over(p); ) yield* a.stay(p, 0.5, note, pose, face);
}
/** Geht eine Reihe von Punkten ab, ohne Wegenetz. */
export function* geht(p: Person, a: Acting, note: string, pts: readonly XZ[], speed?: number): Script {
  p.note = note;
  for (const q of pts) yield* a.line(p, q, speed);
}
/** Wer hat an diesem Angebot gerade einen Platz? Leer, solange hier niemand lebt. */
export const besetzt = (w: World, id: OfferId): readonly Person[] => (w.people.visits.rooms.has(id) ? w.people.visits.at(id) : []);
export const stürmt = (w: World): boolean => w.weather.kind === 'sturm';
