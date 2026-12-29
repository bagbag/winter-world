import { strike } from '../../../audio/cues.ts';
import { mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { TakeName } from '../../../audio/takes.ts';
import type { SoundPlan } from '../../contract.ts';
import { abstand, landet, nacht, weg } from './kitz.ts';

const milking = [hours(6, 11), hours(16, 20)] as const;
/** Bergdorf. Die Kapelle läutet aus src/audio/cues.ts. */
export const sound: SoundPlan = {
  kinds: { ziegen: mixed(seldom('mäh', 0.12, [9, 30], [1.25, 1.5]), seldom('schelle', 0.1, [1.5, 7], [0.7, 0.8])) },
  cues: {
    // Leise, wie auf der Tafel steht. Darunter schnarcht der Berg, beim dritten Mal meckern die Ziegen.
    'ding:kapellenglocke': (s, mal) => {
      strike(s, [66.8, 16.2, -23.6], 12, 90, [['kirchenglocke', 0.02, 0.15, 1.68], ['kirchenglocke', 0.88, 0.1, 1.68], ...(mal % 3 ? [] : [['mäh', 0.5, 0.35, 1.35], ['mäh', 0.9, 0.3, 1.5], ['schelle', 0.4, 0.2, 0.75]] as const)]);
      if (mal % 3) s.kit.fetch('schnarchen', { what: 'laut', art: 'schnarchen' }, s.now + 1.5, (b) => {
        const v = b && s.open({ at: [68, 15, -30], near: 14, reach: 60, gain: 1 }, 'welt', true);
        if (!v) return;
        v.once = true;
        v.strip.play(b, s.now + 0.5, 0.4, 0.6);
      });
    },
    // Das Kitz zuerst und am höchsten, dann eine nach der anderen. Wo es landet, federt der Schirm oder poltert das Dach.
    'ding:ziegen': (s, mal) => {
      const nachts = nacht(s.w.hour), reihe = [1.9, 1.15, 1.3, 1.05, 1.45].map((r, i) => ['mäh', i * abstand(mal, nachts), 0.42, r] as const);
      strike(s, [70, 12.5, -20.6], 10, 60, [...reihe, ['schelle', 0.1, 0.2, 0.9], ...(nachts ? [] : landet(weg(mal)).map(({ ort, t }) => (ort === 'schirm' ? ['wumms', t, 0.4, 2.2] : ort === 'boden' || ort === 'kante' ? ['schneeball', t, 0.25, 0.9] : ['holz', t, 0.4, 0.6]) as readonly [TakeName, number, number, number]))]);
    },
  },
  sounds: () => [
    { id: 'bergdorf/brunnen', kind: 'wasser', at: [63.5, 11.6, -23.4], near: 6, reach: 30, gain: 0.6 },
    { id: 'bergdorf/backofen', kind: 'öfchen', at: [62.4, 12, -28.3], near: 6, reach: 28, level: hours(5, 19) },
    { id: 'bergdorf/käsefeuer', kind: 'öfchen', at: [70.8, 11.8, -21], near: 6, reach: 28, level: (w) => milking[0](w) + milking[1](w) },
    { id: 'bergdorf/ziegen', kind: 'ziegen', at: [73, 12.5, -20.6], near: 8, reach: 45, level: hours(7, 19) },
  ],
};
