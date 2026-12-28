import { bed, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { ALLEE, BLAESEREI } from '../lage.ts';
import { blasgang } from './gang.ts';
import { stateOf } from './zustand.ts';

/** Glasbläserei und Kugelallee */
export const sound: SoundPlan = {
  kinds: {
    glutloch: bed('glasofen', 0.3, 0.8),
    // Perles Atem: hörbar, solange die Kugel wächst
    atem: bed('wind', 0.4, 1.3, { type: 'bandpass', frequency: 1300, Q: 0.8 }),
    abkühlen: mixed(seldom('knistern', 0.12, [0.2, 1.4], [1.7, 2.3]), seldom('eisriss', 0.04, [2, 6], [1.9, 2.4])),
  },
  sounds: () => {
    const gang = (w: Parameters<typeof stateOf>[0]) => stateOf(w).blaeserei.gang ?? -1, pipe = spot(BLAESEREI, -0.4, 1.2, 2.55);
    return [
      { id: 'glas/ofen', kind: 'glutloch', at: spot(BLAESEREI, -2.7, 1.2, 0.2), near: 7, reach: 46, level: (w) => (gang(w) >= 0 && gang(w) < 0.25 ? 1 : 0.6) },
      { id: 'glas/atem', kind: 'atem', at: pipe, near: 8, reach: 49, level: (w) => (gang(w) > 0.26 && gang(w) < 0.64 ? 1 : 0), drive: (w) => 0.8 + 0.4 * blasgang(gang(w)).r },
      { id: 'glas/abkühlen', kind: 'abkühlen', at: pipe, near: 8, reach: 46, level: (w) => (gang(w) > 0.64 && gang(w) < 0.92 ? 1 : 0) },
      { id: 'glas/kugeln', kind: 'windspiel', at: spot(BLAESEREI, 0, 5, 3.35), near: 9, reach: 51, gain: 0.7 },
      { id: 'glas/allee', kind: 'windspiel', at: spot(ALLEE, 0, 3, 0), near: 11, reach: 55 },
    ];
  },
};
