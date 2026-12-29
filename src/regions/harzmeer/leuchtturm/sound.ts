import { strike } from '../../../audio/cues.ts';
import { seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned } from '../../hear.ts';
import { WINCH } from '../masse.ts';
import { DOWN, UP, sandwinde } from '../zustand.ts';
import { BLITZE, TURMSPITZE, oben } from './dienst.ts';
import { HORN, HUT, TOWER } from './masse.ts';

/** Dreht sich die Trommel gerade? */
const turning = (t: number): boolean => (t > UP[0] && t < UP[1]) || (t > DOWN[0] && t < DOWN[1]);
const cranked = manned('harzmeer/leuchtturm:winde');
/** Leuchtturm und Sandbank. Das Horn meldet sich nur bei Nebel und Sturm. */
export const sound: SoundPlan = {
  kinds: { sandkurbel: seldom('knarren', 0.14, [0.7, 1.6], [0.7, 0.95]) },
  cues: {
    'ding:nebelhorn': (s, mal) => strike(s, [TOWER[0] + HORN[0], TOWER[1] + 1.8, TOWER[2] + HORN[1]], 16, 160, [['nebelhorn', 0, 0.5], ['möwe', 0.5, 0.3], ['möwe', 1.1, 0.25, 1.1], ...(mal % 3 ? [] : [['möwe', 1.5, 0.35, 1.3], ['möwe', 1.9, 0.3, 0.9]] as const)]),
    // Die Taschenlampe klickt bei jedem Blitz, die Flamme faucht, die Möwe schimpft.
    [TURMSPITZE]: (s) => {
      const da = oben(s.w);
      strike(s, [TOWER[0], TOWER[1] + 18, TOWER[2]], 14, 90, da === 'flamme' ? [['zisch', 0, 0.16, 0.7]] : da === 'möwe' ? [['möwe', 0.05, 0.3], ['möwe', 0.7, 0.2, 1.2]] : Array.from({ length: BLITZE }, (_, i) => ['relais', 0.12 + i, 0.3, 1.2] as const));
    },
  },
  sounds: () => [
    { id: 'leuchtturm/brandung', kind: 'meer', at: [TOWER[0] + 4, TOWER[1], TOWER[2] + 8], near: 14, reach: 70, gain: 0.7 },
    { id: 'sandbank/kurbel', kind: 'sandkurbel', at: [WINCH[0] + 3.7, WINCH[1] + 1.2, WINCH[2]], near: 7, reach: 34, level: (w) => (turning(sandwinde(w).t) ? cranked(w) : 0) },
    { id: 'leuchtturm/horn', kind: 'nebelhorn', at: [TOWER[0], TOWER[1] + 14, TOWER[2]], near: 26, reach: 190, level: (w) => (w.weather.kind === 'nebel' || w.weather.kind === 'sturm' ? 1 : 0) },
    { id: 'leuchtturm/hütte', kind: 'öfchen', at: [HUT.at[0], HUT.at[1] + 1.2, HUT.at[2]], near: 6, reach: 28 },
  ],
};
