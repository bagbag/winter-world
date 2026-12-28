import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:großesding': {
    sekunden: 5, weit: 22,
    sagt: (_, { mal, wer }) =>
      mal > 5 ? 'Boing! Es hat eindeutig Spaß.' : mal > 2 ? 'Boing! Es ist gehüpft! Das steht auf keinem Schild.' : mal > 1 ? 'Zwick! Jetzt hat es geschnappt. Ganz vorsichtig.'
      : wer.length ? 'Brumm! Es hat gewackelt. Alle haben es gesehen.' : 'Brumm! Es hat gewackelt. Niemand hat es gesehen.',
  },
};
