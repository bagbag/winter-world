import { bed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';

/** Bauhof */
export const sound: SoundPlan = {
  kinds: {
    schlosser: seldom('klopfen', 0.3, [0.5, 3.4], [0.8, 0.95]),
    salz: bed('bach', 0.3, 1.6, { type: 'highpass', frequency: 3200 }),
  },
  sounds: () => [
    { id: 'bauhof/ofen', kind: 'öfchen', at: [5.1, 1, 55.6], near: 5, reach: 27 },
    // Am Schlitten wird geschraubt, solange er in der Halle steht.
    { id: 'bauhof/schlosser', kind: 'schlosser', at: [10.2, 1.2, 57.3], near: 8, reach: 46, level: (w) => (w.events.t.schlitten! < 0 && w.hour > 7 && w.hour < 19.5 ? 1 : 0) },
    {
      id: 'bauhof/salz', kind: 'salz', at: [-19.2, 2.8, 57], near: 8, reach: 42,
      level: (w) => (w.weather.snowfall > 0.02 && w.traffic.cars.some((c) => c.name.includes('Flocke') && c.parked && c.lane === c.home.lane && c.s === c.home.s) ? 1 : 0),
    },
  ],
};
