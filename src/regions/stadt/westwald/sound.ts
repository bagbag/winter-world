import { seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { HOCHSITZ } from './lage.ts';

/** Westwald. Wind, Meisen und Eule kommen aus src/audio. */
export const sound: SoundPlan = {
  kinds: { hochsitz: seldom('knarren', 0.2, [2, 9], [0.6, 0.85]), bacheis: seldom('eisriss', 0.12, [18, 50], [0.7, 1]) },
  sounds: () => [
    { id: 'westwald/hochsitz', kind: 'hochsitz', at: [HOCHSITZ.x, 3, HOCHSITZ.z], near: 8, reach: 46, level: (w) => (w.weather.wind > 0.2 ? Math.min(1, w.weather.wind * 1.6) : 0) },
    { id: 'westwald/bach', kind: 'bacheis', at: [-94, 0, -17], near: 8, reach: 42, level: hours(20, 6) },
  ],
};
