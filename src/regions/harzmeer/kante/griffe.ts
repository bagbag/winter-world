import { mausImNest } from '../../../sim/maus.ts';
import type { Griffe } from '../../contract.ts';
import { HAHN, MAUS, munter } from './zustand.ts';

export const griffe: Griffe = {
  [MAUS]: {
    sekunden: 7,
    sagt: (w, { mal }) =>
      mausImNest(w) < 1 ? 'Niemand da. Das Nest ist noch warm.' : mal > 5 ? 'Sie zieht das Taschentuch höher. Das heißt: genug.' : munter(w.hour) ? 'Sie schaut dich an und spitzt die Ohren. Ihr seid jetzt bekannt.' : mal > 2 ? 'Ein Auge geht auf. Dann geht es wieder zu.' : 'Ein Ohr zuckt. Sie träumt von Käse und möchte dabei bleiben.',
  },
  [HAHN]: {
    sekunden: 20, weit: 12,
    sagt: (_, { mal }) => (mal > 4 ? 'Weiter geht er nicht auf. Der See hat schon gefragt, was los ist.' : 'Mehr See, mehr Schwung. Das Rad freut sich, der See sagt nichts.'),
  },
};
