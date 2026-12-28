import { strike } from '../../../audio/cues.ts';
import { mixed, seldom } from '../../../audio/kinds.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { bestellt } from '../land/miene.ts';
import { NASE } from '../land/lage.ts';
import { LAGE, MITTE, nachts } from './index.ts';

const awake = (w: World): number => 1 - nachts(w.hour);
/** Schafweide: Die Kleinen rufen hoch, Kloß ruft tief. */
export const sound: SoundPlan = {
  kinds: {
    herde: mixed(seldom('mäh', 0.17, [4, 13], [0.8, 0.95]), seldom('mäh', 0.13, [7, 22], [1.2, 1.4]), seldom('schelle', 0.09, [0.8, 3.5], [0.62, 0.72])),
    fussel: seldom('wuff', 0.14, [25, 70], [1.15, 1.3]),
    tränke: seldom('eisriss', 0.06, [3, 11], [1.5, 2]),
  },
  cues: {
    // Große rufen tief, kleine hoch. Beim dritten Mal rufen alle, und Fussel fragt nach.
    'ding:schafherde': (s) => {
      const tipp = griff(s.w, 'ding:schafherde').tipps.at(-1);
      if (!tipp) return;
      const { x, y, z } = tipp.wo, hoch = 0.85 + (Math.abs(x * 7.3 + z * 3.1) % 1) * 0.5;
      strike(s, [x, y, z], 9, 60, awake(s.w) < 0.5 ? [['mäh', 0.02, 0.22, hoch * 0.8]] : tipp.nr % 3 ? [['mäh', 0, 0.4, hoch]] : [['mäh', 0, 0.4, hoch], ['mäh', 0.22, 0.3, 1.35], ['mäh', 0.4, 0.3, 0.75], ['mäh', 0.62, 0.26, 1.15], ['wuff', 1.3, 0.24, 1.2]]);
    },
    // Das tiefste Mäh der Welt, und die Kleinen antworten hoch.
    'ding:hoher-huegel': (s) => {
      const um = bestellt(s.w);
      if (um === null) return;
      const bis = Math.max(0, um - s.w.time), leise = awake(s.w) < 0.5 ? 0.6 : 1;
      strike(s, [NASE.x, NASE.y, NASE.z], 18, 170, [['mäh', bis + 0.3, 0.75 * leise, 0.52]]);
      strike(s, [MITTE[0], 1, MITTE[1]], 13, 80, [['mäh', bis + 1.7, 0.3, 1.25], ['mäh', bis + 2.05, 0.26, 1.45], ['mäh', bis + 2.5, 0.3, 0.95], ['mäh', bis + 2.95, 0.22, 1.35]].map(([n, d, g, r]) => [n, d, (g as number) * leise, r] as ['mäh', number, number, number]));
    },
  },
  sounds: () => [
    { id: 'schafweide/herde', kind: 'herde', at: spot({ x: MITTE[0], z: MITTE[1], ry: 0 }, 0, 1, 2), near: 13, reach: 62, level: awake },
    { id: 'schafweide/hund', kind: 'fussel', at: spot(LAGE.hundehütte, 0, 0.5, 0.6), near: 8, reach: 55, level: awake },
    { id: 'schafweide/tränke', kind: 'tränke', at: spot(LAGE.tränke, 0, 0.5, 0), near: 6, reach: 34 },
    { id: 'schafweide/wagen', kind: 'öfchen', at: spot(LAGE.wagen, 0, 1.4, 0), near: 6, reach: 34 },
  ],
};
