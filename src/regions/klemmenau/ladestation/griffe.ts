import { EIGEN } from '../dienst.ts';
import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:ladehebel': {
    sekunden: 7, weit: 14,
    tut: (w) => w.chronicle.log('griff', 'An der Ladestation standen kurz alle Säulen auf Grün. Drei Ausgeruhte sind sofort losgehüpft.', 3),
    sagt: (w, { mal }) =>
      w.power.level[EIGEN]! < 0.5 ? 'Klack. Nichts. Heute ist sogar die Batterie leer.' : mal > 5 ? 'Klack! Voller als voll geht nicht.' : mal > 1 ? 'Klack! Noch ein Schlückchen Strom.' : 'Klack! Alles auf Grün.',
  },
};
