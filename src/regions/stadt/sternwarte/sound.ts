import { bed } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { ORT } from './index.ts';
const FOOT = [...ORT, 0] as const;
/** Lupe schläft bis mittags und wacht auf, wenn man ihr zu nahe kommt. */
export const sound: SoundPlan = {
  kinds: { schnarchen: bed('schnurren', 0.9, 0.75, { type: 'bandpass', frequency: 260, Q: 0.6 }) },
  sounds: () => [
    { id: 'sternwarte/ofen', kind: 'öfchen', at: spot(FOOT, 1.3, 0.8, -4.5), near: 6, reach: 27, level: hours(16, 4) },
    { id: 'sternwarte/schnarchen', kind: 'schnarchen', at: spot(FOOT, 0, 1.2, -4), near: 6, reach: 30, level: (w) => (w.hour > 6.5 && w.hour < 12.5 && Math.hypot(w.viewer.x - ORT[0], w.viewer.y - ORT[1], w.viewer.z - ORT[2]) > 15 ? 1 : 0) },
    { id: 'sternwarte/kinder', kind: 'stimmen', at: spot(FOOT, 4.3, 1.2, 2.6), near: 8, reach: 46, level: hours(18, 19.5), drive: () => 1, seed: 31 },
  ],
};
