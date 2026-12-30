import { net } from '../../hear.ts';
import type { Griffe } from '../../contract.ts';
import { DRUCKPRESSE, RUF } from './masse.ts';

const Q = net('Bücherkuppen');
export const griffe: Griffe = {
  // Wie schnell sie läuft, steht in zustand.ts, Bild und Ton folgen ihr.
  [DRUCKPRESSE]: {
    sekunden: 10, takt: { dauer: RUF }, weit: 14,
    sagt: (w, { mal }) =>
      (w.power.level[Q] ?? 1) < 0.5 ? 'Kling! Mehr geht nicht, der Strom ist weg.'
      : mal % 3 === 0 ? 'Halt, das reicht für die ganze Welt!' : mal % 3 === 2 ? 'Extrablatt! Extrablatt! Jemand hat noch einmal getippt.' : 'Kling! Die Presse läuft an. Extrablatt!',
  },
};
