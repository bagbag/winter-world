import { strike } from '../../../audio/cues.ts';
import type { World } from '../../../sim/world.ts';
import { griff } from '../../../sim/griffe.ts';
import type { SoundPlan } from '../../contract.ts';
import { SCHLAG } from './turm.ts';

/** Bis zu welchem Schlag (in Sekunden seit dem ersten Zug am Seil) schon geläutet ist */
const bestellt = new WeakMap<World, { beginn: number; bis: number }>();

export const sound: SoundPlan = {
  cues: {
    // Je Ausschlag ein Schlag, im Takt des Bilds. Wer weiterzieht, verlängert nur.
    'ding:kirchenglocke': (s) => {
      const { seit } = griff(s.w, 'ding:kirchenglocke'), beginn = s.w.time - seit, alt = bestellt.get(s.w);
      let bis = alt && Math.abs(alt.beginn - beginn) < 0.01 ? alt.bis : 0;
      const hits: ['kirchenglocke', number, number][] = [];
      for (let t = SCHLAG / 2; t < seit + 6; t += SCHLAG) if (t > bis) hits.push(['kirchenglocke', t - seit, 0.4]), (bis = t);
      bestellt.set(s.w, { beginn, bis });
      // Das Seil knarrt sofort, die Glocke braucht einen Ausschlag bis zum ersten Schlag.
      strike(s, [-20.24, 2, -13.1], 12, 60, [['knarren', 0, 0.3, 0.9]]);
      if (hits.length) strike(s, [-22, 13, -16], 34, 420, hits);
    },
  },
};
