import { mausImNest, mausVerhindert } from '../../../sim/maus.ts';
import type { Griffe } from '../../contract.ts';
import { KEKSKRÜMEL, MAUSWEG, bricht, HÖCHSTENS } from './keks.ts';
import { ANTWORT, streich } from './mausfilm.ts';
import { HAHN, MAUS, munter } from './zustand.ts';

export const griffe: Griffe = {
  [MAUS]: {
    sekunden: ANTWORT,
    da: (w) => (mausImNest(w) < 1 ? null : munter(w.hour) ? 'Die Maus ist wach.' : 'Die Maus schläft. Pst!'),
    sagt: (w, { mal }) =>
      mausImNest(w) < 1 ? 'Niemand da. Das Nest ist noch warm.' : {
        kichert: munter(w.hour) ? 'Hihi! Das kitzelt! Ihr seid jetzt bekannt.' : 'Hihi! Das kitzelt! Eben hat sie noch geschlafen.',
        niest: 'Ha, ha, hatschi! Ein Barthaar war im Weg.', versteckt: 'Weg ist sie! Nein, da unter dem Taschentuch.',
      }[streich(mal)],
  },
  [KEKSKRÜMEL]: {
    sekunden: MAUSWEG.dauer + 1,
    nein: (w) => ({ schlaf: 'Pst! Am Keks schläft jemand mit Krallen.', arbeit: 'Die Maus hat gerade zu tun. Der Keks läuft nicht weg.' })[mausVerhindert(w)!] ?? null,
    sagt: (w) => {
      const { t, nr, ab } = bricht(w);
      if (!ab) return t > MAUSWEG.legt ? 'Der ist für dich. Sie hat ihn extra ausgesucht.' : 'Halt, der Keks wird noch gebraucht! Sie trägt schon einen Turm.';
      if (t > MAUSWEG.greift) return 'Noch einer! Den holt sie auf dem Rückweg.';
      if (t > 0) return 'Noch ein Krümel! Sie trägt sie alle auf dem Kopf.';
      return nr === 1 ? 'Knack! Ein Krümel. Irgendwo in der Kante spitzt jemand die Ohren.' : nr <= HÖCHSTENS ? 'Knack! Einen für sie, einen für dich. Sie rechnet genau.' : 'Knack! Dein Turm ist voll. Den nächsten behält sie selbst.';
    },
  },
  [HAHN]: {
    sekunden: 20, weit: 12,
    sagt: (_, { mal }) => (mal > 4 ? 'Weiter geht er nicht auf. Der See hat schon gefragt, was los ist.' : 'Mehr See, mehr Schwung. Das Rad freut sich, der See sagt nichts.'),
  },
};
