import { strike } from '../../../audio/cues.ts';
import type { SoundPlan } from '../../contract.ts';
import { SPALT, ZU, wer } from './laden.ts';
import { HERAUF, HINEIN, PLATSCH, QUAKT, antwort } from './zisterne.ts';

/** Burgruine. Das Lagerfeuer knistert aus src/audio/sources.ts. */
export const sound: SoundPlan = {
  cues: {
    // Die Kurbel rattert, solange der Ball fällt. Dann platscht es, und jemand antwortet: das Echo oder der Frosch.
    'ding:zisterne': (s, mal) => {
      const quak = (t: number, g: number, tief = 1) => [['knarren', t, g, 1.5 * tief], ['knarren', t + 0.17, g * 0.9, 1.9 * tief]] as const;
      const fall = Array.from({ length: 9 }, (_, i) => ['zahn', HINEIN + 0.1 + i * 0.31, 0.2 - i * 0.015, 1.5] as const);
      const platsch = (t: number, g: number) => [['schneeball', t, 0.6 * g, 0.6], ['wumms', t + 0.02, 0.3 * g, 1.6], ['becher', t + 0.1, 0.12 * g, 0.7]] as const;
      strike(s, [-80.36, 9, -29.48], 10, 70, [['schneeball', HINEIN, 0.12, 1.4], ...fall, ...platsch(PLATSCH, 1),
        ...(antwort(mal) === 'echo' ? [...platsch(PLATSCH + 0.95, 0.45), ...platsch(PLATSCH + 1.75, 0.2)] : [...quak(PLATSCH + 0.6, 0.2, 0.8), ...QUAKT.flatMap((q) => quak(PLATSCH + HERAUF + q, 0.45))])]);
    },
    'ding:turmladen': (s, mal) => strike(s, [-83.1, 15.4, -32], 10, 70, [['holz', 0, 0.6, 0.7], ['wumms', 0.02, 0.35, 1.3], ['schneeball', 0.15, 0.25, 0.7], ['knarren', SPALT, 0.35, 0.8],
      ...(wer(mal) === 'schild' ? [['holz', 1.7, 0.2, 1.5], ['holz', 2.1, 0.15, 1.6]] as const : []), ['holz', ZU + 0.08, 0.5, 0.75]]),
  },
};
