import { bed, counted } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { KUPPEL, ORT, blick, geweckt, schlaeft, zaehne } from './index.ts';

const FOOT = [...ORT, 0] as const;
/** So viele Zähne je Sekunde müssen es sein (2 Grad), sonst schleicht die Kuppel lautlos. */
const LEISE = 0.4;
/** Lupe schläft bis mittags und wacht auf, wenn man ihr zu nahe kommt. */
export const sound: SoundPlan = {
  kinds: {
    schnarchen: bed('schnurren', 0.9, 0.75, { type: 'bandpass', frequency: 260, Q: 0.6 }),
    zahnkranz: counted(['zahn', 0, 0.35, 1.25]),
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
