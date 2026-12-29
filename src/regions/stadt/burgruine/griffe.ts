import type { World } from '../../../sim/world.ts';
import type { Griffe } from '../../contract.ts';
import { LADEN_MERKT, SCHEU, wer } from './laden.ts';
import { MERKT, antwort } from './zisterne.ts';

/** Fenster der Turmkammer in Tischkoordinaten, wie `ORTE.kammer` in index.ts */
const KAMMER = [-83.55, 15.35, -33.85] as const;
/** Aus der Nähe ist der Laden schon zu, bevor jemand klopft. */
const zu = ({ viewer: v }: World): boolean => v.present && Math.hypot(v.x - KAMMER[0], v.y - KAMMER[1], v.z - KAMMER[2]) < SCHEU;
const BRUNNEN = { echo: 'Der Schneeball fällt. Und fällt. Und fällt. Horch!', augen: 'Noch einer! Horch, wer diesmal antwortet.', frosch: 'Und noch einer. Gleich schaut jemand nach, wer hier wirft.' } as const;

export const griffe: Griffe = {
  'ding:zisterne': { sekunden: MERKT, weit: 10, sagt: (_, { mal }) => BRUNNEN[antwort(mal)] },
  'ding:turmladen': {
    sekunden: LADEN_MERKT, weit: 10,
    sagt: (w, { mal }) => {
      const art = wer(mal);
      if (art === 'schild') return 'Rumms! Eine Hand hält ein Schild heraus: Niemand da!';
      if (art === 'zwei') return 'Rumms! Jetzt drängeln sich zwei im Spalt, ein Großer und ein Kleiner.';
      if (w.hour > 1.5 && w.hour < 4.8) return 'Klopf, klopf. Jemand blinzelt heraus. Er war schon im Bett.';
      return zu(w) ? 'Klopf, klopf. Ein Spalt geht auf, und jemand schaut nach.' : 'Rumms, zu! Ein Spalt geht auf, und jemand schaut nach.';
    },
  },
};
