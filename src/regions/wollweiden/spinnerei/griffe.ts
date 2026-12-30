import type { Griff, Griffe } from '../../contract.ts';
import { SPINNRAD } from './takt.ts';
import { HÄUSER, SEKUNDEN, mütze, schläfrig } from './lupfen.ts';

const lüpft: Griff = {
  sekunden: SEKUNDEN, weit: 12,
  sagt: (w, { mal }) =>
    mal % 3 === 0 ? 'Hoppla, über die Augen! Wer hat das Licht ausgemacht?'
    : mal % 3 === 2 ? (schläfrig(w) ? 'Gute Nacht! Gute Nacht! Das ganze Dorf gähnt zurück.' : 'Guten Tag! Guten Tag! Das ganze Dorf grüßt zurück.')
    : schläfrig(w) ? 'Gääähn. Das Haus lüpft die Mütze im Halbschlaf.' : 'Guten Tag! Das Haus lüpft die Mütze.',
};
export const griffe: Griffe = {
  ...Object.fromEntries(HÄUSER.map((h) => [mütze(h), lüpft])),
  [SPINNRAD]: {
    sekunden: 7, weit: 14,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Huiii! Dem Haus wird schon ganz schwindelig.' : mal % 3 === 2 ? 'Schneller, Rädchen! Das reicht für einen Schal.' : 'Surr! Das große Rad spinnt los.'),
  },
};
