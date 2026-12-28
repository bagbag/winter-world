import type { SoundPlan } from '../../contract.ts';
import { HUT, TOWER } from './masse.ts';

/** Leuchtturm. Das Horn meldet sich nur bei Nebel und Sturm. */
export const sound: SoundPlan = {
  sounds: () => [
    { id: 'leuchtturm/brandung', kind: 'meer', at: [TOWER[0] + 4, TOWER[1], TOWER[2] + 8], near: 14, reach: 70, gain: 0.7 },
    { id: 'leuchtturm/horn', kind: 'nebelhorn', at: [TOWER[0], TOWER[1] + 14, TOWER[2]], near: 26, reach: 190, level: (w) => (w.weather.kind === 'nebel' || w.weather.kind === 'sturm' ? 1 : 0) },
    { id: 'leuchtturm/hütte', kind: 'öfchen', at: [HUT.at[0], HUT.at[1] + 1.2, HUT.at[2]], near: 6, reach: 28 },
  ],
};
