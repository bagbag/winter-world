import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:garderobenglocke': {
    sekunden: 6, weit: 12,
    tut: (w) => w.chronicle.log('griff', 'In der Garderobe klingelte es, und alle Mäntel fuhren einmal im Kreis. Sieben Leute zeigten auf denselben.', 3),
    sagt: (w, { mal }) =>
      mal > 5 ? 'Pling! Dem Riesenmantel wird schwindlig.' : mal > 1 ? 'Pling! Noch eine Runde.' : w.hour < 6 || w.hour >= 21 ? 'Pling. Nachts fahren die Mäntel nur für sich.' : 'Pling! Alle Mäntel fahren Karussell.',
  },
};
