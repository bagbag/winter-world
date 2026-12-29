import type { Griffe } from '../../contract.ts';
import { MERKT, fang } from './fang.ts';

export const griffe: Griffe = {
  'ding:angel': {
    sekunden: MERKT, weit: 8,
    sagt: (_, { mal }) => {
      const was = fang(mal), neu = mal <= 3;
      if (was === 'links') return neu ? 'Es ruckt! Ein Stiefel. Ansgar stellt ihn zu den anderen.' : 'Es ruckt! Schon wieder ein Stiefel.';
      if (was === 'rechts') return neu ? 'Noch einer! Jetzt ist es ein Paar.' : 'Und da ist der zweite dazu.';
      return neu ? 'Ein Fisch! Ansgar setzt ihn zurück, und die Stiefel hüpfen hinterher.' : 'Der Fisch schon wieder! Er wollte nur seine Stiefel holen.';
    },
  },
};
