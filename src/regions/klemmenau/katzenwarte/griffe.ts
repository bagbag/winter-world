import type { Griffe } from '../../contract.ts';
import { katze } from '../dienst.ts';
import { KATZENGLOCKE } from './lage.ts';

export const griffe: Griffe = {
  [KATZENGLOCKE]: {
    sekunden: 6, weit: 22,
    sagt: (w, { mal }) =>
      katze(w) >= 0 ? 'Bimmel, bimmel! Sie ist wirklich da!'
      : mal % 3 === 0 ? 'Bimmel, bimmel! Das glaubt jetzt keiner mehr.' : mal % 3 === 2 ? 'Bimmel! Immer noch keine Katze. Aber alle schauen hoch.' : 'Bimmel, bimmel! Katzenalarm! Nein, nur geübt.',
  },
};
