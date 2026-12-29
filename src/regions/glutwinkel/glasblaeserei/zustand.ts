import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { busy } from '../dienst.ts';
import { GANG, PINSEL } from './gang.ts';
import { KUGEL, blase } from './pusten.ts';
import { LATERNEN, MULDEN, REGAL, type AlleeState, type BlaesereiState, type KartonState } from './index.ts';

/** Perles Schicht in Stunden */
const SHIFT = [14.5, 22] as const;
/** Kugeln eines Tages. Um 18 Uhr trägt Perle sie in den Karton, am nächsten Tag gehen sie auf die Reise. */
const DAILY = 9, CARRY = 18;

/** Wie die Kamera steht, weiß erst build.ts. */
type Werkstatt = Omit<BlaesereiState, 'zu' | 'ruhig'>;
export type Glas = { readonly blaeserei: Werkstatt; readonly allee: AlleeState; readonly karton: KartonState };
/** Pfeife und Pinsel bewegen sich nur, solange dort jemand arbeitet. Der Vorrat folgt Tag und Stunde, bis die Ware K4 fährt. */
export function stateOf(w: World): Glas {
  const blow = busy(w, 'glutwinkel/glasblaeserei:pfeife'), paint = busy(w, 'glutwinkel/glasblaeserei:malertisch');
  const h = w.hour, late = h >= CARRY, made = Math.round(5 * smooth(SHIFT[0], CARRY, h) + 4 * smooth(CARRY, SHIFT[1], h)), sent = Math.round(DAILY * smooth(9, 17, h));
  return {
    blaeserei: {
      time: w.time, gang: blow === null ? null : (blow / GANG) % 1, nummer: 4280 + Math.floor(w.time / GANG),
      regal: Math.min(REGAL, 12 + made - (late ? DAILY : 0)), pinsel: paint === null ? 1 : Math.min(1, ((paint / PINSEL) % 1) * 1.2), blase: blase(griff(w, KUGEL), w.time),
    },
    allee: { brennen: LATERNEN },
    karton: { kugeln: MULDEN - sent + (late ? DAILY : 0), erste: 85 + (w.day - 1) * DAILY + sent },
  };
}
