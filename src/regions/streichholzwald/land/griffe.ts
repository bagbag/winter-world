import type { World } from '../../../sim/world.ts';
import type { Griffe } from '../../contract.ts';
import { KUGEL, SEKUNDEN } from './kugel.ts';
import { GRUND, SPAN } from './lage.ts';

/** Wer auf der Leiter oder der Bahn ist, hat Vorfahrt: Neben ihm ist kein Platz für eine Kugel. */
const rutscht = (w: World): boolean => w.people.list.some((p) => p.visible && Math.hypot(p.x - SPAN.x, p.z - SPAN.z) < 7 && p.y > GRUND + 1.5);
export const griffe: Griffe = {
  [KUGEL]: {
    sekunden: SEKUNDEN, weit: 16, nein: (w) => (rutscht(w) ? 'Da rutscht gerade jemand. Gleich ist die Bahn wieder frei.' : null),
    sagt: (_, { mal }) =>
      mal % 3 === 0 ? 'Wettrennen! Rot gegen Blau, und am Ende gewinnen beide.' : mal % 3 === 2 ? 'Die wird noch dicker! Achtung, Holzlocke!' : 'Da rollt eine Schneekugel und wird mit jeder Runde dicker.',
  },
};
