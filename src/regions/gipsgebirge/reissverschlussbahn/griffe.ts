import type { Griffe } from '../../contract.ts';

/** Die Klappe in der Rückseite des Bergs. Wer drinnen antwortet, weiß niemand. */
export const griffe: Griffe = {
  'ding:bergklappe': {
    sekunden: 2.4,
    sagt: (w, { mal }) =>
      mal > 6 ? 'Drinnen seufzt jemand: „Ja doch, wir schieben ja schon!“' : mal > 2 ? 'Es klopft zurück. Drinnen lacht jemand.' : w.hour >= 22 || w.hour < 6 ? 'Klopf, klopf, klopf, ganz leise. Im Berg ist noch jemand wach.' : 'Klopf, klopf, klopf. Es klopft von innen zurück!',
  },
};
