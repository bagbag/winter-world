import type { Griffe } from '../../contract.ts';
import { PINGUINE, SPRUNG, anstoßen, losgesprungen, schläft } from './schlange.ts';

export const griffe: Griffe = {
  [PINGUINE]: {
    // Bis der Letzte einer Reihe wieder auf dem Eis steht
    sekunden: SPRUNG + 2, weit: 20,
    stets: anstoßen,
    da: (w) => (schläft(w) ? 'Die Pinguine schlafen im Stehen.' : 'Die Pinguine stehen am Sprungbrett an.'),
    sagt: (w, { mal }) =>
      schläft(w) ? (mal > 2 ? 'Jetzt lehnen alle. Gute Nacht, kleine Knöpfe.' : mal > 1 ? 'Einer lehnt sich an, dann lehnen sich alle an.' : 'Pst! Sie schlafen im Stehen. Sonst ist der Platz in der Schlange weg.')
      : losgesprungen(w) > 1 ? 'Alle auf einmal! Nur der mit dem Schwimmring passt lieber auf das Eis auf.'
      : !losgesprungen(w) ? 'Die ganze Schlange klatscht. Mit Flossen klingt das nach Pfannkuchen.'
      : w.weather.kind === 'sturm' ? 'Platsch! Der mit dem Schwimmring ist drin. Pinguine nennen das Badewetter.' : 'Platsch! Der mit dem Schwimmring hat sich getraut. Oder er ist ausgerutscht.',
  },
};
