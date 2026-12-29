import { bell } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { strike } from '../../../audio/cues.ts';
import { griff } from '../../../sim/griffe.ts';
import { leise } from '../../../sim/loeschke.ts';
import { glocke, glockenschwung } from './life.ts';
import { WACHE } from './plan.ts';

/** Feuerwache. Die Glocke ist in Wolle gepackt. */
export const sound: SoundPlan = {
  kinds: { wollglocke: bell('gong', 0.7, 0.8, { type: 'lowpass', frequency: 1100 }) },
  // Die Schläge folgen dem Ausschlag. Hier kommen nur der Ruck am Seil und beim dritten Mal der Eimer dazu.
  cues: { 'ding:feuerglocke': (s, mal) => strike(s, [WACHE[0] + 4.35, WACHE[1] + 2, WACHE[2]], 12, 90, [['gong', 0.02, 0.34, 0.8], ...(mal % 3 ? [] : [['becher', 0.2, 0.4, 0.55], ['becher', 0.7, 0.35, 0.6], ['becher', 1.2, 0.3, 0.55]] as const)]) },
  sounds: () => [{ id: 'feuerwache/glocke', kind: 'wollglocke', at: [-266, WACHE[1] + 14.2, WACHE[2]], near: 12, reach: 90, level: (w) => (w.time < glocke(w).bis + 4 || griff(w, 'ding:feuerglocke').schwung ? leise(w) : 0), drive: glockenschwung }],
};
