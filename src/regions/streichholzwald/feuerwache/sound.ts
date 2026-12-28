import { bell } from '../../../audio/kinds.ts';
import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { glocke } from './life.ts';
import { WACHE } from './plan.ts';

/** Wie `laeuten` in build.ts: 1, solange Löschke am Seil zieht, danach pendelt sie aus */
const pull = (w: World): number => smooth(0, 0.8, w.time - glocke(w).von) * (1 - smooth(0, 2.5, w.time - glocke(w).bis));
/** Feuerwache. Die Glocke ist in Wolle gepackt. */
export const sound: SoundPlan = {
  kinds: { wollglocke: bell('gong', 0.7, 0.8, { type: 'lowpass', frequency: 1100 }) },
  sounds: () => [{ id: 'feuerwache/glocke', kind: 'wollglocke', at: [-266, WACHE[1] + 14.2, WACHE[2]], near: 12, reach: 90, level: (w) => (pull(w) > 0.02 ? 1 : 0), drive: (w) => Math.sin(w.time * 5.2) * 0.5 * pull(w) }],
};
