import { mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { BUCH, VORLESER, seite } from './masse.ts';
import { buch } from './zustand.ts';

export const sound: SoundPlan = {
  kinds: { papierrascheln: mixed(seldom('papier', 0.2, [1.5, 5], [0.7, 1])) },
  sounds: () => [{ id: 'aufklappbuch/seiten', kind: 'papierrascheln', at: spot(BUCH, VORLESER.u, seite(VORLESER.u), -4), near: 8, reach: 45, level: (w) => (buch(w).bilder.some((b) => b.auf) ? 1 : 0) }],
};
