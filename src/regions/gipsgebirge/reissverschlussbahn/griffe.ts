import type { World } from '../../../sim/world.ts';
import type { Griffe } from '../../contract.ts';
import { BRUNNEN, SEKUNDEN, gips } from './gips.ts';

/** Der Quirl trifft, wer gerade da ist. Der Satz darf nur von denen reden. */
const gequirlt = (w: World, mal: number): string => {
  const { auf, schüttelt } = gips(w).spritzer.at(-1)!, leute = auf.filter((z) => typeof z !== 'number').length;
  if (mal % 3 === 0 && schüttelt?.nachbar != null) return typeof schüttelt.nachbar === 'object' ? 'Einer schüttelt sich. Jetzt hat der Nachbar zwei Mützen!' : leute ? 'Einer schüttelt sich, und das Gipsmännchen bekommt alles ab.' : mal > 3 ? 'Die Gipsmännchen möchten auch mal quirlen.' : 'Lauter Gipsmännchen! Eins schüttelt sich, sein Nachbar bekommt es ab.';
  return leute ? (mal > 1 ? 'Noch eine Ladung! Die Mützen wachsen.' : 'Platsch! Wer hier ist, trägt jetzt eine weiße Mütze.') : mal > 1 ? 'Platsch! Der Gips auf den Bänken bekommt einen Bauch.' : 'Platsch! Gerade sitzt keiner hier, nur der Gips nimmt Platz.';
};
/** Die Klappe in der Rückseite des Bergs. Wer drinnen antwortet, weiß niemand. */
export const griffe: Griffe = {
  [BRUNNEN]: { sekunden: SEKUNDEN, weit: 12, sagt: (w, { mal }) => gequirlt(w, mal) },
  'ding:bergklappe': {
    sekunden: 2.4,
    sagt: (w, { mal }) =>
      mal > 6 ? 'Drinnen seufzt jemand: „Ja doch, wir schieben ja schon!“' : mal > 2 ? 'Es klopft zurück. Drinnen lacht jemand.' : w.hour >= 22 || w.hour < 6 ? 'Klopf, klopf, klopf, ganz leise. Im Berg ist noch jemand wach.' : 'Klopf, klopf, klopf. Es klopft von innen zurück!',
  },
};
