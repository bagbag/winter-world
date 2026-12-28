import type { Source } from '../cabin/types.ts';
import { LIED } from '../../regions/stadt/altstadt/maus.ts';
import { MÄUSE, klingt, stille } from '../../sim/kirchenstille.ts';
import { schau, type Bühne } from './quelle.ts';

/** Kirchenbank links, zweite Reihe von hinten: vorn die Gemeinde, links die Orgel, in der Mitte Altar und Stern, der Baum weit rechts. Lage wie in regions/stadt/altstadt/innen.ts. */
const X = -22, Z = -21, BANK = { x: -1.8, y: 1.42, z: 1.35 } as const;

export function inDerBank(b: Bühne): Source {
  return (w, out) => {
    const hoch = b.hoch();
    schau(out, X + BANK.x, BANK.y, Z + BANK.z, X - (hoch ? 0.95 : 0.75), hoch ? 1.9 : 1.75, Z - 6.4);
    out.look = { side: 1.1, up: 0.75, down: 0.4 };
    out.veil = 0;
    // Ein leiser Tipp: Die Orgel antwortet, die Kerzen werden heller, eine Maus nach der anderen kommt dazu.
    out.rat = 'Tipp auf die Kerzen.';
    out.ziel = { x: X, y: 1.55, z: Z - 6 };
    out.tipp = () => {
      const nr = klingt(w), { mäuse } = stille(w);
      b.klang(`orgel-${((nr - 1) % 3) + 1}`, { x: X - 1.4, y: 2, z: Z - 5 });
      b.klang('maus', { x: X + LIED[0]![0], y: 1, z: Z + LIED[0]![2] });
      if (nr % 5 === 0) b.bitte({ kind: 'berühren', thing: 'ding:kirchenglocke' });
      return { ok: true, when: 'sofort', text: nr % 5 === 0 ? 'Die große Glocke läutet.' : nr <= MÄUSE && mäuse ? 'Die Orgel spielt. Eine Maus kommt und singt mit.' : 'Die Orgel spielt, die Kerzen leuchten.' };
    };
    out.after = { x: X, y: 3, z: Z + 9, yaw: 0, pitch: 0.2, dist: 24 };
    return out;
  };
}
