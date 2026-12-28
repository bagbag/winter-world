import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:thermosdeckel': {
    sekunden: 8, weit: 14,
    tut: (w) => w.chronicle.log('griff', 'Am Räumhof zischte die Kanne. Wirtin Nachschlag sagt, das war der Dampf. Pflugfahrer Schipper sagt, das war das Mittagessen.', 3),
    sagt: (w, { mal }) =>
      mal > 5 ? 'Gleich ist der Dampf raus. Das Wetteramt meldet schon Nebel.' : w.hour < 5 || w.hour >= 22 ? 'Pfff. Oben dreht sich jemand um und träumt von Suppe.' : 'Pfff! Und der Schnee rutscht vom Deckel.',
  },
};
