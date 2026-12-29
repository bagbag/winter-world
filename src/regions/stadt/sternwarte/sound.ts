import { strike } from '../../../audio/cues.ts';
import { bed, counted } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { KUPPEL, ORT, blick, geweckt, schlaeft, zaehne } from './index.ts';
import { WINKER, WINKSCHILD } from './zustand.ts';

const FOOT = [...ORT, 0] as const;
/** So viele Zähne je Sekunde müssen es sein (2 Grad), sonst schleicht die Kuppel lautlos. */
const LEISE = 0.4;
/** Lupe schläft bis mittags und wacht auf, wenn man ihr zu nahe kommt. */
export const sound: SoundPlan = {
  kinds: {
    schnarchen: bed('schnurren', 0.9, 0.75, { type: 'bandpass', frequency: 260, Q: 0.6 }),
    zahnkranz: counted(['zahn', 0, 0.35, 1.25]),
  },
  cues: {
    // Wer winkt, ruft auch. Beim dritten Mal klingelt es dazu.
    'ding:winkschild': (s, mal) => {
      strike(s, spot(FOOT, ...WINKSCHILD), 8, 40, [['holz', 0, 0.22, 1.6], ...(mal % 3 ? [] : [['schelle', 0.2, 0.2, 1.5], ['schelle', 0.65, 0.2, 1.7], ['schelle', 1.1, 0.18, 1.5]] as const)]);
      const wer = s.w.people.list.filter((p) => p.visible && Math.abs(p.x - WINKER.x) < WINKER.halb && Math.abs(p.z - WINKER.z) < WINKER.halb).slice(0, 3);
      wer.forEach((p, i) => s.folk.say(p, mal % 3 ? 'gruß' : 'staunen', 0.25 + i * 0.3));
    },
    // Klack, klack machen die Lider. Dann funkelt die Linse.
    'ding:fernrohr': (s, mal) => strike(s, spot(FOOT, ...KUPPEL), 10, 60, [['holz', 0, 0.3, 1.5], ['holz', 0.24, 0.26, 1.7], ...(mal === 2 ? [['holz', 0.48, 0.28, 1.5], ['holz', 0.7, 0.24, 1.7]] as const : []), ['schelle', 0.55, 0.2, 1.7], ['schelle', 0.85, 0.16, 2], ...(mal % 3 ? [] : [['zahn', 0.1, 0.35], ['zahn', 0.4, 0.35, 1.1], ['zahn', 0.7, 0.35, 1.2], ['zahn', 1.1, 0.35, 1.1], ['zahn', 1.6, 0.3]] as const)]),
  },
  sounds: () => {
    let was = 0, at = 0, passed = 0;
    return [
      { id: 'sternwarte/ofen', kind: 'öfchen', at: spot(FOOT, 1.3, 0.8, -4.5), near: 6, reach: 27, level: hours(16, 4) },
      { id: 'sternwarte/schnarchen', kind: 'schnarchen', at: spot(FOOT, 0, 1.2, -4), near: 6, reach: 30, level: (w) => (schlaeft(w.hour) && !geweckt(w, ORT) ? 1 : 0) },
      { id: 'sternwarte/kinder', kind: 'stimmen', at: spot(FOOT, 4.3, 1.2, 2.6), near: 8, reach: 46, level: hours(18, 19.5), drive: () => 1, seed: 31 },
      {
        id: 'sternwarte/zahnkranz', kind: 'zahnkranz', at: spot(FOOT, ...KUPPEL), near: 7, reach: 34,
        drive: (w) => {
          const now = zaehne(blick(w).stand), step = Math.abs(now - was);
          if (step > LEISE * (w.time - at)) passed += step;
          was = now;
          at = w.time;
          return passed;
        },
      },
    ];
  },
};
