/** Wer gerade an einem Gerät arbeitet und seit wann. Die Abläufe in life.ts tragen sich ein, die Modelle bewegen sich danach. Ohne three. */
import { perWorld } from '../../core/per-world.ts';
import type { Person } from '../../sim/people.ts';
import type { Acting, OfferId, Script } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';

const book = perWorld('glutwinkel/dienst', () => new Map<OfferId, { readonly since: number; hands: number }>());

/** Sekunden, seit an diesem Platz gearbeitet wird. null: Dort ist niemand. */
export function busy(w: World, id: OfferId): number | null {
  const s = book(w).get(id);
  return s ? w.time - s.since : null;
}
/**
 * Arbeit im Takt eines Geräts. Beginnt mit einem vollen Umlauf und hört erst an dessen Ende auf, damit nichts mitten in der Bewegung stehen bleibt.
 * Wer dazukommt, übernimmt den laufenden Takt. `act` bekommt den Fortschritt des Umlaufs, 0…1.
 */
export function* takt(p: Person, a: Acting, id: OfferId, period: number, act: (u: number) => void): Script {
  const w = a.world, all = book(w), s = all.get(id) ?? { since: w.time, hands: 0 }, lap = () => Math.floor((w.time - s.since) / period);
  all.set(id, s);
  s.hands++;
  p.speed = 0;
  try {
    for (let last = lap(); ; last = lap()) {
      act(((w.time - s.since) / period) % 1);
      yield;
      if (lap() !== last && a.over(p)) return;
    }
  } finally {
    if (!--s.hands) all.delete(id);
  }
}
