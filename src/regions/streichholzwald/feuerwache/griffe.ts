import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:feuerglocke': {
    sekunden: 7, weit: 24,
    sagt: (w, { mal, wer }) =>
      mal > 5 ? 'Es brennt immer noch nicht. Brandwart Löschke ist sehr zufrieden.' : mal > 2 ? 'Bong! Jetzt übt auch der Eimer.' : mal > 1 ? 'Bong! Gut geübt. Noch einmal, sagt Löschke.'
      : wer.length ? 'Bong! Alle schauen. Nur eine Übung.' : w.hour > 22 || w.hour < 5.5 ? 'Bong! Leise wie Wolle. Löschke schläft weiter.' : 'Bong! Es brennt nicht. Es ist eine Übung.',
  },
};
