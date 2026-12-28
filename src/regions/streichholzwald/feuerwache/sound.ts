import { bell } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { glocke, glockenschwung } from './life.ts';
import { WACHE } from './plan.ts';

/** Feuerwache. Die Glocke ist in Wolle gepackt. */
export const sound: SoundPlan = {
  kinds: { wollglocke: bell('gong', 0.7, 0.8, { type: 'lowpass', frequency: 1100 }) },
  sounds: () => [{ id: 'feuerwache/glocke', kind: 'wollglocke', at: [-266, WACHE[1] + 14.2, WACHE[2]], near: 12, reach: 90, level: (w) => (w.time < glocke(w).bis + 4 ? 1 : 0), drive: glockenschwung }],
};
