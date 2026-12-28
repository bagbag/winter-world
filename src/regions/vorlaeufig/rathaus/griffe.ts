import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:schraubzwinge': {
    sekunden: 8, weit: 26,
    tut: (w) => w.chronicle.log('griff', 'Jemand hat an der Schraubzwinge gedreht. Vorläufig hält trotzdem, vorläufig.', 3),
    sagt: (_, { mal, wer }) =>
      mal > 5 ? 'Fester geht es nicht. Bürgermeisterin Skizze hat das Knarren bis ins Rathaus gehört.' : mal > 2 ? 'Knarz! Plopp! Da hüpft sogar der Aufzug.' : mal > 1 ? 'Knarz! Nicht drehen, steht da. Jetzt kommt noch mehr Leim.' : wer.length ? 'Knarz! Alle schauen, ob noch alles hält. Es quillt nur ein wenig Leim.' : 'Knarz! Es hält noch alles. Nur ein wenig Leim quillt heraus.',
  },
};
