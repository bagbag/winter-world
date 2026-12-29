import type { Griffe } from '../../contract.ts';
import { HEITER } from './zustand.ts';

export const griffe: Griffe = {
  'ding:wetterhäuschen': {
    sekunden: 6, weit: 16,
    sagt: (w, { mal }) =>
      mal % 3 === 0 ? 'Beide auf einmal? Jetzt stecken sie fest!' : mal % 3 === 2 ? 'Wieder getauscht! Die Karten auf der Tafel blättern gleich mit.'
      : w.weather.cloud < HEITER ? 'Die Dame geht hinein, der Herr kommt heraus. Schneit es gleich?' : 'Der Herr geht hinein, die Dame kommt heraus. Scheint gleich die Sonne?',
  },
};
