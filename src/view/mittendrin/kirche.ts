import type { Source } from '../cabin/types.ts';
import { schau, type Bühne } from './quelle.ts';

/** Kirchenbank links, zweite Reihe von hinten: vorn die Gemeinde, links die Orgel, in der Mitte Altar und Stern, der Baum weit rechts. Lage wie in regions/stadt/altstadt/innen.ts. */
const X = -22, Z = -21, BANK = { x: -1.8, y: 1.42, z: 1.35 } as const;

export function inDerBank(b: Bühne): Source {
  return (_w, out) => {
    const hoch = b.hoch();
    schau(out, X + BANK.x, BANK.y, Z + BANK.z, X - (hoch ? 0.95 : 0.75), hoch ? 1.9 : 1.75, Z - 6.4);
    out.look = { side: 1.1, up: 0.75, down: 0.4 };
    out.veil = 0;
    out.after = { x: X, y: 3, z: Z + 9, yaw: 0, pitch: 0.2, dist: 24 };
    return out;
  };
}
