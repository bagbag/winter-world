import { bed, counted, seldom } from '../../../audio/kinds.ts';
import type { World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { TEMPO, dreht, ruehrt, webt } from './takt.ts';

const turning = (w: World): number => (dreht(w) ? 1 : 0);
/** Spinnerei: Rad und Webstuhl hängen an derselben Welle und gehen nur, wenn jemand sie bedient. */
export const sound: SoundPlan = {
  kinds: {
    // Eine Umdrehung dauert 10,5 s, einmal je Runde knarzt die Achse.
    wasserrad: bed('mühle', 0.26, 0.8),
    radachse: counted(['knarren', 0, 0.16, 0.6]),
    stubenwebstuhl: bed('webstuhl', 0.3, 0.9, { type: 'lowpass', frequency: 1600 }),
    färbekessel: seldom('schneeball', 0.1, [0.5, 1.6], [0.45, 0.6]),
    garnbrunnen: seldom('papier', 0.08, [1.5, 5], [0.5, 0.65], { type: 'lowpass', frequency: 1500 }),
  },
  sounds: () => [
    { id: 'spinnerei/rad', kind: 'wasserrad', at: [-231, 4.5, 129], near: 7, reach: 48, level: turning },
    { id: 'spinnerei/achse', kind: 'radachse', at: [-231, 4.5, 129], near: 7, reach: 48, level: turning, drive: (w) => (w.time * TEMPO) / (Math.PI * 2) },
    { id: 'spinnerei/webstuhl', kind: 'stubenwebstuhl', at: [-236, 2, 123.5], near: 8, reach: 48, level: (w) => (webt(w) ? 1 : 0) },
    { id: 'spinnerei/färbekessel', kind: 'färbekessel', at: [-244.5, 1.2, 125], near: 6, reach: 38, level: (w) => (ruehrt(w) ? 1 : 0) },
    { id: 'spinnerei/leinen', kind: 'flattern', at: [-251, 2, 130], near: 8, reach: 49 },
    { id: 'spinnerei/brunnen', kind: 'garnbrunnen', at: [-230, 1, 138.5], near: 6, reach: 34 },
  ],
};
