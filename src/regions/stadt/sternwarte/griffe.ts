import type { Griffe } from '../../contract.ts';
import { schlaeft } from './zustand.ts';

export const griffe: Griffe = {
  'ding:fernrohr': {
    sekunden: 5, weit: 14,
    sagt: (w, { mal }) =>
      mal > 5 ? 'Jetzt ist ihm schwindlig. Lupe schreibt: Das Große Auge spielt gern.' : mal > 2 ? 'Es dreht sich vor Freude einmal ganz herum.' : schlaeft(w.hour) ? 'Es blinzelt. Lupe schläft vormittags, das Fernrohr nicht ganz.' : mal > 1 ? 'Es zwinkert zweimal. Das heißt: Ich dich auch.' : 'Es zwinkert zurück. Lupe trägt es ins Beobachtungsbuch ein.',
  },
};
