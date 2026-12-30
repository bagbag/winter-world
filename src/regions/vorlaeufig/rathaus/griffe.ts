import type { Griffe } from '../../contract.ts';
import { BLUBB } from './brunnen.ts';

export const griffe: Griffe = {
  'ding:badebrunnen': {
    sekunden: 7, takt: { dauer: BLUBB }, weit: 16,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Platsch! Für eine Zeichnung ist er ganz schön nass.' : mal % 3 === 2 ? 'Blubber, blubber! Höher geht es auf Papier nicht.' : 'Blubb! Und da sagt noch einer, der ist nur gemalt.'),
  },
  'ding:papprathaus': {
    sekunden: 6, weit: 22,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Boing! Die Feder ist zu lang. Kuckuck, hier unten!' : mal % 3 === 2 ? 'Kuckuck! Es ist halb elf. Oder drei. Ungefähr.' : 'Kuckuck! Das ganze Rathaus ist aus Pappe, der Vogel auch.'),
  },
  'ding:schraubzwinge': {
    sekunden: 8, weit: 26,
    tut: (w) => w.chronicle.log('griff', 'Jemand hat an der Schraubzwinge gedreht. Vorläufig hält trotzdem, vorläufig.', 3),
    sagt: (_, { mal, wer }) =>
      mal > 5 ? 'Fester geht es nicht. Bürgermeisterin Skizze hat das Knarren bis ins Rathaus gehört.' : mal > 2 ? 'Knarz! Plopp! Da hüpft sogar der Aufzug.' : mal % 3 === 2 ? 'Knarz! Nicht drehen, steht da. Jetzt kommt noch mehr Leim.' : wer.length ? 'Knarz! Alle schauen, ob noch alles hält. Es quillt nur ein wenig Leim.' : 'Knarz! Es hält noch alles. Nur ein wenig Leim quillt heraus.',
  },
};
