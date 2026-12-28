import type { Griffe } from '../../contract.ts';
import { nachts } from './masse.ts';

export const griffe: Griffe = {
  'ding:schafherde': {
    sekunden: 6, weit: 16,
    sagt: (w, { mal }) =>
      nachts(w.hour) > 0.5 ? (mal > 2 ? 'Mäh, sagt es. Das heißt: Morgen wieder.' : 'Ein Auge geht auf. Dann geht es wieder zu.')
      : mal > 6 ? 'Zwirn fängt noch einmal von vorn an zu zählen.' : mal > 2 ? 'Mäh! Wenn einer hüpft, hüpfen alle.' : mal > 1 ? 'Mäh! Und jetzt mit Drehung.' : 'Mäh! Einmal hoch und wieder herunter.',
  },
};
