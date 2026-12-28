import { strike } from '../../../audio/cues.ts';
import type { SoundPlan } from '../../contract.ts';

/** Die Fabrik ist vorn offen, trotzdem klingt sie nach drinnen: Man hört ihre Griffe nur in der Nähe. */
const NAH = 9, WEIT = 60;

export const sound: SoundPlan = {
  cues: {
    'ding:wunschrad': (s, mal) => void strike(s, [-72.9, 12.4, 67.6], NAH, WEIT, [['zahn', 0, 0.3, 1 + (mal % 5) * 0.06], ['klangstab', 0.12, 0.22, 1 + (mal % 7) * 0.12]]),
    'ding:farbtopf': (s) => void strike(s, [-74, 11.3, 67.5], NAH, WEIT, [['becher', 0, 0.22, 0.7], ['becher', 0.2, 0.16, 0.8]]),
    'ding:dampfpfeife': (s) => void strike(s, [-108.3, -1.4, 68.1], NAH * 2, WEIT * 3, [['dampfpfeife', 0, 0.34, 1.12], ['zisch', 1.2, 0.18]]),
    'ding:kakaoglocke': (s) => void strike(s, [-80, 4, 73.9], NAH, WEIT, [0, 0.22, 0.44, 0.66].map((t) => ['schelle', t, 0.34] as const)),
    'ding:werkskreisel': (s) => void strike(s, [-78, -4, 72], NAH, WEIT, [['holz', 0, 0.3, 1.2], ['holz', 0.5, 0.18, 1.5]]),
    'ding:krümelkiste': (s) => void strike(s, [-69, -4, 72], NAH, WEIT, [['papier', 0, 0.3], ['knarren', 0.3, 0.2, 1.3]]),
  },
};
