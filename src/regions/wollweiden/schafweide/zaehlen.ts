import { perWorld } from '../../../core/per-world.ts';
import type { Acting, Script } from '../../../sim/visit.ts';
import type { Person } from '../../../sim/people.ts';

/** Weiter kommt Zwirn nicht. */
export const NEUN = 9;
/** Perlen, die Zwirn am Zählrahmen herübergeschoben hat. Die Ansicht liest mit. */
export const zählung = perWorld('wollweiden/schafweide/zählung', () => ({ perlen: 0 }));

const WORTE = ['eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'] as const;
/** Zählt im Sitzen, wird dabei müde und nickt bei neun ein. `sag` erfährt jede Zahl. */
export function* zählen(p: Person, a: Acting, schläft: string, sag: (n: number) => void = () => {}): Script {
  for (let n = 1; n <= NEUN && !a.over(p); n++) {
    sag(n);
    p.mood = n > 6 ? 'müde' : 'ruhig';
    yield* a.stay(p, 1.6 + n * 0.3, `zählt Schafe: ${WORTE[n - 1]}`, 'sitz');
  }
  p.mood = 'müde';
  for (const till = a.world.time + 45; !a.over(p) && a.world.time < till; ) yield* a.stay(p, 1, schläft, 'schlaf');
}
