import type { Griffe } from '../../contract.ts';
import { GRIFF_SEKUNDEN } from '../land/miene.ts';
import { nachts } from './masse.ts';

export const griffe: Griffe = {
  'ding:schafherde': {
    sekunden: 6, weit: 16,
    sagt: (w, { mal }) =>
      nachts(w.hour) > 0.5 ? (mal > 2 ? 'Mäh. Die ganze Weide hüpft und schläft dabei weiter.' : 'Mäh? Ein kleiner Hüpfer im Halbschlaf.')
      : mal > 6 ? 'Zwirn fängt noch einmal von vorn an zu zählen.' : mal > 2 ? 'Mäh! Wenn einer hüpft, hüpfen alle.' : mal > 1 ? 'Mäh! Und jetzt mit Drehung.' : 'Mäh! Einmal hoch und wieder herunter.',
  },
  // Der Hügel liegt hinter der Weide. Was er tut, steht in land/miene.ts, wer ihm antwortet, hier und bei den Mühlen.
  'ding:hoher-huegel': {
    sekunden: GRIFF_SEKUNDEN, weit: 18,
    sagt: (_, { mal }) =>
      mal > 6 ? 'Der Hügel bleibt dabei: Er ist ein Schaf.' : mal > 3 ? 'Der Hügel zwinkert. Das bleibt unter uns.' : mal > 1 ? 'Der Hügel kichert in die Wolle.' : 'Der Hügel macht ein Auge auf. Moment, ein Auge?',
  },
};
