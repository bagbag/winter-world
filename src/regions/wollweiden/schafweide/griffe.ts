import type { Griffe } from '../../contract.ts';
import { GRIFF_SEKUNDEN } from '../land/miene.ts';
import { AUSREISSER, ruft } from './ausreisser.ts';
import { HÜPFER, nachts } from './masse.ts';

export const griffe: Griffe = {
  'ding:schafherde': {
    sekunden: 6, weit: 16,
    da: (w) => (nachts(w.hour) > 0.5 ? 'Die Schafe schlafen.' : 'Die Schafe grasen.'),
    sagt: (w, { mal }) =>
      nachts(w.hour) > 0.5 ? (mal > 2 ? 'Mäh. Die ganze Weide hüpft und schläft dabei weiter.' : 'Mäh? Ein kleiner Hüpfer im Halbschlaf.')
      : mal > 6 ? 'Zwirn fängt noch einmal von vorn an zu zählen.' : mal > 2 ? 'Mäh! Wenn einer hüpft, hüpfen alle.' : mal > 1 ? 'Mäh! Und jetzt mit Drehung.' : 'Mäh! Einmal hoch und wieder herunter.',
  },
  [AUSREISSER]: {
    sekunden: 6, takt: { dauer: HÜPFER }, weit: 12,
    sagt: (w, { mal }) => ({
      gerufen: 'Krümel, komm heim! Schon hopst er los.', läuft: 'Krümel hopst schon heim. So schnell er kann.',
      daheim: mal > 1 ? 'Noch ist Krümel daheim. Noch.' : 'Hier oben steht Krümel am liebsten. Gerade ist er auf der Weide.',
    })[ruft(w)],
  },
  // Der Hügel liegt hinter der Weide. Was er tut, steht in land/miene.ts, wer ihm antwortet, hier und bei den Mühlen.
  'ding:hoher-huegel': {
    sekunden: GRIFF_SEKUNDEN, weit: 18,
    sagt: (_, { mal }) =>
      mal > 6 ? 'Der Hügel bleibt dabei: Er ist ein Schaf.' : mal > 3 ? 'Der Hügel zwinkert. Das bleibt unter uns.' : mal > 1 ? 'Der Hügel kichert in die Wolle.' : 'Der Hügel macht ein Auge auf. Moment, ein Auge?',
  },
};
