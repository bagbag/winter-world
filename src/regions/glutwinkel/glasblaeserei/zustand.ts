import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { LATERNEN, MULDEN, REGAL, type AlleeState, type BlaesereiState, type KartonState } from './index.ts';

/** Ein Blasgang in Sekunden, Perles Schicht in Stunden */
const GANG = 40, SHIFT = [14.5, 22] as const;
/** Kugeln eines Tages. Um 18 Uhr trägt Perle sie in den Karton, am nächsten Tag gehen sie auf die Reise. */
const DAILY = 9, CARRY = 18;

export type Glas = { readonly blaeserei: BlaesereiState; readonly allee: AlleeState; readonly karton: KartonState };
/** Perles Tageslauf, allein aus Tag, Stunde und Zeit. Der Vorrat steht fest, bis die Ware K4 fährt. */
export function stateOf(w: Pick<World, 'day' | 'hour' | 'time'>): Glas {
  const h = w.hour, late = h >= CARRY, made = Math.round(5 * smooth(SHIFT[0], CARRY, h) + 4 * smooth(CARRY, SHIFT[1], h)), sent = Math.round(DAILY * smooth(9, 17, h));
  return {
    blaeserei: {
      time: w.time, gang: h >= SHIFT[0] && h < SHIFT[1] ? (w.time / GANG) % 1 : null, nummer: 4280 + Math.floor(w.time / GANG),
      regal: Math.min(REGAL, 12 + made - (late ? DAILY : 0)), pinsel: Math.min(1, ((w.time / 90) % 1) * 1.2),
    },
    allee: { brennen: LATERNEN },
    karton: { kugeln: MULDEN - sent + (late ? DAILY : 0), erste: 85 + (w.day - 1) * DAILY + sent },
  };
}
