import type { Griffe } from '../../contract.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import { WINKER, schlaeft } from './zustand.ts';

/** Wer gerade auf der Terrasse steht, auch Lupe */
const terrasse = (w: World): readonly Person[] => w.people.list.filter((p) => p.visible && Math.abs(p.x - WINKER.x) < WINKER.halb && Math.abs(p.z - WINKER.z) < WINKER.halb);

export const griffe: Griffe = {
  'ding:fernrohr': {
    sekunden: 5, weit: 14,
    // Nachts fällt dabei eine Sternschnuppe. Mehr als eine zugleich gibt es nicht.
    tut: (w) => { if (w.daylight < 0.2 && w.weather.cloud < 0.7) w.events.trigger('sternschnuppe'); },
    sagt: (w, { mal }) =>
      w.events.t.sternschnuppe === 0 ? 'Es zwinkert zurück. Und da fällt eine Sternschnuppe!' : mal > 5 ? 'Jetzt ist ihm schwindlig. Lupe schreibt: Das Große Auge spielt gern.' : mal > 2 ? 'Es dreht sich vor Freude einmal ganz herum.' : schlaeft(w.hour) ? 'Es blinzelt. Lupe schläft vormittags, das Fernrohr nicht ganz.' : mal > 1 ? 'Es zwinkert zweimal. Das heißt: Ich dich auch.' : 'Es zwinkert zurück. Lupe trägt es ins Beobachtungsbuch ein.',
  },
  'ding:winkschild': {
    sekunden: 4.5,
    stets: (w, mal) => { for (const p of terrasse(w)) w.people.winkt(p, 3, mal % 3 === 0); },
    sagt: (w, { mal }) => {
      const da = terrasse(w).length > 0;
      return mal % 3 === 0 ? (da ? 'Jetzt hüpfen alle, sogar der Schneemann!' : 'Der Schneemann hüpft vor Freude!') : mal > 1 ? 'Der Schneemann mit dem Papprohr winkt auch.' : da ? 'Alle auf der Terrasse winken zurück.' : 'Auf der Terrasse ist gerade niemand. Aber der Schneemann winkt!';
    },
  },
};
