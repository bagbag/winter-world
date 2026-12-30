import type { Griff, Griffe } from '../../contract.ts';
import { MÜHLEN } from './zustand.ts';

/** Angepustet dreht sie wie bei Sturm, auch wenn gar kein Wind geht. Das Tempo steht in zustand.ts, Bild und Ton folgen ihm. */
const pustet = (erst: string): Griff => ({
  sekunden: 9, weit: 16,
  sagt: (_, { mal }) => (mal % 3 === 0 ? 'Huiii! Jetzt drehen alle drei um die Wette.' : mal % 3 === 2 ? 'Noch einmal pusten! Das Mehl fliegt schon fast.' : erst),
});
const ERST = ['Pfff! Ritsch saust los. Sie hat es immer eilig.', 'Pfff! Ratsch dreht los und zählt leise mit.', 'Pfff! Rutsch ist aufgewacht und tut, als wäre nichts.'] as const;
export const griffe: Griffe = Object.fromEntries(MÜHLEN.map((id, i) => [id, pustet(ERST[i]!)]));
