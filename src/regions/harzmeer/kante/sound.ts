import { strike } from '../../../audio/cues.ts';
import { bed, seldom } from '../../../audio/kinds.ts';
import { griff } from '../../../sim/griffe.ts';
import type { SoundPlan } from '../../contract.ts';
import { BRETTER, FLOOR, NEST, STECKER, WHEEL } from './masse.ts';
import { KEKS } from '../../../world/fundstuecke.ts';
import { HÖCHSTENS, KEKSKRÜMEL, MAUSWEG, runde } from './keks.ts';
import { streich } from './mausfilm.ts';
import { HAHN, MAUS, munter } from './zustand.ts';

/** Die Kante klingt nach Wasser und Holz. Die Nachbarin schnurrt nicht, sie schläft nur gründlich. */
export const sound: SoundPlan = {
  kinds: { ablauf: bed('bach', 0.3, 1.1), wasserrad: seldom('knarren', 0.09, [2.6, 3.4], [0.9, 1.05]), mausschlaf: bed('schnurren', 0.12, 1.7), stecker: bed('trafo', 0.1, 1.2), bretter: seldom('knarren', 0.1, [5, 14], [0.6, 0.85]) },
  cues: {
    // Ein Rascheln im Papier, dann kichert sie, niest oder raschelt noch einmal unter dem Tuch
    [MAUS]: (s, mal) => strike(s, [NEST[0] - 1.5, NEST[1] + 1, NEST[2]], 7, 45, [['papier', 0.05, 0.3, 1.2], ...({
      kichert: [0.7, 1.2, 1.7, 2.3].map((t) => ['meise', t, 0.16, 1.9] as const),
      niest: [['schnurren', 0.4, 0.16, 1.9], ['papier', 1.5, 0.45, 1.8], ['meise', 1.5, 0.16, 1.3]] as const,
      versteckt: [['papier', 0.4, 0.3, 1.4], ['papier', 2, 0.3, 1.2], ...[2.8, 3.3, 3.8].map((t) => ['meise', t, 0.16, 1.9] as const)] as const,
    })[streich(mal)]]),
    // Ein Knacks. Beginnt eine Runde, piept die Maus, wenn sie oben ist, wenn sie zugreift und wenn sie etwas hinlegt.
    [KEKSKRÜMEL]: (s) => {
      const r = runde(s.w), neu = !r || r.t < 0.05;
      return strike(s, [KEKS.x + 3, KEKS.y + 1, KEKS.z + 1], 14, 90, [
        ...(neu || r.brüche.length < HÖCHSTENS ? [['knirsch', 0, 0.5, 1.3], ['holz', 0.5, 0.16, 1.9]] as const : [['knirsch', 0, 0.14, 2]] as const),
        ...(neu ? [['meise', MAUSWEG.kommt + 1.4, 0.14, 1.7], ['meise', MAUSWEG.greift + 0.6, 0.16, 1.9], ['meise', MAUSWEG.legt + 0.8, 0.16, 1.5], ['holz', MAUSWEG.legt + 0.5, 0.14, 2]] as const : []),
      ]);
    },
    [HAHN]: (s) => strike(s, [WHEEL[0] - 1.5, -1.8, 76.6], 7, 60, [['knarren', 0, 0.35, 1.5], ['bach', 0.5, 0.4, 1.25]]),
  },
  sounds: () => [
    { id: 'kante/ablauf', kind: 'ablauf', at: [WHEEL[0] - 0.6, FLOOR, 76.6], near: 6, reach: 38, drive: (w) => 1 + 0.5 * griff(w, HAHN).schwung },
    { id: 'kante/rad', kind: 'wasserrad', at: [WHEEL[0], WHEEL[1], WHEEL[2]], near: 4, reach: 22 },
    { id: 'kante/maus', kind: 'mausschlaf', at: [NEST[0] - 1.5, NEST[1] + 1, NEST[2]], near: 3, reach: 15, level: (w) => (munter(w.hour) ? 0 : 0.6 + 0.4 * Math.sin((w.time * Math.PI * 2) / 5)) },
    { id: 'kante/stecker', kind: 'stecker', at: [STECKER[0], STECKER[1], STECKER[2]], near: 3, reach: 16 },
    { id: 'kante/steg', kind: 'bretter', at: [(BRETTER.x0 + BRETTER.x1) / 2, FLOOR, 78], near: 8, reach: 34 },
  ],
};
