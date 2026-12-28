import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:stempel': {
    sekunden: 5, weit: 14,
    tut: (w) => w.chronicle.log('griff', 'Die Stempelstelle hat gestempelt. Beamter Frist prüft noch, was.', 3),
    sagt: (w, { mal }) =>
      mal > 5 ? 'Klonk! Das Formular hat jetzt mehr Stempel als Papier.' : mal > 1 ? 'Klonk! Doppelt gestempelt hält besser.' : w.hour < 7 || w.hour >= 18 ? 'Klonk! Das zählt als Überstunde.' : 'Klonk! Genehmigt. Was genau, steht im nächsten Antrag.',
  },
};
