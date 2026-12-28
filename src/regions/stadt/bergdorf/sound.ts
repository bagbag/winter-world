import { mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';

const milking = [hours(6, 11), hours(16, 20)] as const;
/** Bergdorf. Die Kapelle läutet aus src/audio/cues.ts. */
export const sound: SoundPlan = {
  kinds: { ziegen: mixed(seldom('mäh', 0.12, [9, 30], [1.25, 1.5]), seldom('schelle', 0.1, [1.5, 7], [0.7, 0.8])) },
  sounds: () => [
    { id: 'bergdorf/brunnen', kind: 'wasser', at: [63.5, 11.6, -23.4], near: 6, reach: 30, gain: 0.6 },
    { id: 'bergdorf/backofen', kind: 'öfchen', at: [62.4, 12, -28.3], near: 6, reach: 28, level: hours(5, 19) },
    { id: 'bergdorf/käsefeuer', kind: 'öfchen', at: [70.8, 11.8, -21], near: 6, reach: 28, level: (w) => milking[0](w) + milking[1](w) },
    { id: 'bergdorf/ziegen', kind: 'ziegen', at: [73, 12.5, -20.6], near: 8, reach: 45, level: hours(7, 19) },
  ],
};
