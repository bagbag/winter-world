import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:frühling': {
    sekunden: 9, weit: 18,
    sagt: (_, { mal }) =>
      mal > 5 ? 'Uaaah! Der Frühling möchte bitte noch bis März schlafen.' : mal > 2 ? 'Uaaah! Jetzt ist er wach. Rundherum blüht es.' : mal > 1 ? 'Uaaah! Er blinzelt schon. Noch mehr Blumen!' : 'Uaaah! Der Frühling gähnt. Ein paar Blumen schauen nach, wer da klopft.',
  },
};
