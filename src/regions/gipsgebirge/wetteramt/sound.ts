import { strike } from '../../../audio/cues.ts';
import { bed, seldom } from '../../../audio/kinds.ts';
import type { World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, spot } from '../../hear.ts';
import { SCHREIBTISCH, kurbelt } from './dienst.ts';
import { DECK, LAGE } from './masse.ts';

const cranked = (w: World): number => (kurbelt(w) ? 1 : 0);
/** Wetteramt: Mehl auf Papier, und oben singt der Windmesser. */
export const sound: SoundPlan = {
  kinds: {
    rieseln: bed('bach', 0.26, 1.8, { type: 'highpass', frequency: 4200 }),
    löffel: seldom('holz', 0.16, [0.7, 1], [0.95, 1.05]),
    windmesser: bed('wind', 0.9, 1.2, { type: 'bandpass', frequency: 1100, Q: 2 }),
    ballonhaut: seldom('knarren', 0.16, [2, 7], [1.6, 2]),
  },
  cues: {
    'ding:wetterhäuschen': (s, mal) => strike(s, spot(LAGE, -4.9, DECK + 1, 4), 8, 50, [['holz', 0, 0.45, 1.3], ['schelle', 0.1, 0.3, 1.4], ...(mal % 3 === 1 ? [] : mal % 3 === 2 ? [['papier', 0.5, 0.5, 1.1], ['papier', 1.1, 0.5, 1.2]] as const : [['knarren', 0.4, 0.4, 1.5], ['holz', 0.6, 0.4, 1.1], ['holz', 0.95, 0.4, 1], ['knarren', 1.4, 0.3, 1.7]] as const)]),
  },
  sounds: () => [
    { id: 'wetteramt/rieseln', kind: 'rieseln', at: spot(LAGE, 0, 1, 3), near: 8, reach: 42, level: (w) => Math.min(1, 0.4 + w.weather.snowfall + cranked(w) * 0.6) },
    { id: 'wetteramt/kurbel', kind: 'löffel', at: spot(LAGE, -1.6, 5.8, 7.6), near: 8, reach: 46, level: cranked },
    { id: 'wetteramt/windmesser', kind: 'windmesser', at: spot(LAGE, -0.4, 11.8, -6.2), near: 8, reach: 51, level: (w) => (w.weather.wind > 0.12 ? Math.min(1, 0.2 + w.weather.wind) : 0), drive: (w) => 0.7 + w.weather.wind },
    { id: 'wetteramt/schreibmaschine', kind: 'schreibmaschine', at: spot(LAGE, 3.9, DECK + 0.9, -1.6), near: 6, reach: 38, level: manned(SCHREIBTISCH) },
    { id: 'wetteramt/ballon', kind: 'ballonhaut', at: spot(LAGE, -14.9, 5.3, 0), near: 8, reach: 46, level: (w) => (w.weather.wind > 0.5 ? 1 : 0) },
  ],
};
