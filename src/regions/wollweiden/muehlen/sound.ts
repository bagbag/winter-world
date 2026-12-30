import { strike } from '../../../audio/cues.ts';
import type { Scape } from '../../../audio/scape.ts';
import { bed, counted, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import type { World } from '../../../sim/world.ts';
import { muehlen, tempo } from './index.ts';
import { STEG } from './masse.ts';
import { MÜHLEN } from './zustand.ts';

const NAMES = ['ritsch', 'ratsch', 'rutsch'] as const, HUB = [11.3, 10.6, 10] as const, RATE = [0.95, 0.8, 0.62] as const;
/** Die drei Mühlen: hastig, gleichmäßig, träge. Bei Flaute stehen sie, und man hört die Schafe. */
export const sound: SoundPlan = {
  kinds: {
    // Vier Papierflügel je Umdrehung, darunter mahlt es weich
    ...Object.fromEntries(NAMES.map((n, i) => [n, mixed(counted(['papier', 0, 0.16, RATE[i]!]), seldom('knarren', 0.09, [3, 9], [RATE[i]! * 0.8, RATE[i]! * 0.9]))])),
    mahlgang: bed('mahlwerk', 0.24, 0.75, { type: 'lowpass', frequency: 1200 }),
    mehlsteg: mixed(bed('bach', 0.16, 0.7), seldom('knarren', 0.12, [3, 10], [0.6, 0.8])),
  },
  cues: Object.fromEntries(MÜHLEN.map((id, i) => [id, (s: Scape, mal: number) => strike(s, spot(muehlen[i]!, 0, HUB[i]!, 2.2), 12, 80, [['zisch', 0, 0.3, 0.7], ['knarren', 0.15, 0.3, RATE[i]!], ['papier', 0.4, 0.3, RATE[i]!], ['schelle', 0.3, mal % 3 ? 0.12 : 0.3, 1.3]])])),
  sounds: () => [
    ...NAMES.flatMap((name, i) => {
      const o = muehlen[i]!, dreht = (w: World) => (tempo(w)[i]! > 0.01 ? 1 : 0);
      let turn = 0, at = 0;
      return [
        {
          id: `mühlen/${name}`, kind: name, at: spot(o, 0, HUB[i]!, 2.2), near: 8, reach: 53, level: dreht,
          drive: (w: World) => {
            turn += tempo(w)[i]! * Math.max(0, Math.min(0.5, w.time - at));
            at = w.time;
            return (turn / Math.PI) * 2;
          },
        },
        { id: `mühlen/${name}/stein`, kind: 'mahlgang', at: spot(o, 0, 1.4, 0), near: 8, reach: 46, level: dreht, drive: (w: World) => 0.6 + tempo(w)[i]! * 0.4 },
      ];
    }),
    { id: 'mühlen/steg', kind: 'mehlsteg', at: spot(STEG, -2, 0.4, 8), near: 8, reach: 45 },
  ],
};
