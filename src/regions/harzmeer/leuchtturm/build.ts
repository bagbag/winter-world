import { TAU, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { keepersHut, lighthouse } from './lighthouse.ts';
import { HUT, TOWER } from './masse.ts';

/** Quast zündet um 16 Uhr an und wacht bis 7 Uhr. */
const burning = (w: World): boolean => w.hour >= 16 || w.hour < 7;
/** Sein Essen fährt am frühen Abend hinauf, der leere Korb nach dem Frühstück herunter. */
const basket = (h: number): number => smooth(17.2, 17.8, h) + smooth(7, 6.4, h);
/** Sekunden je Umdrehung des Spiegels */
const ROUND = 20;

export const scene: Scene = {
  build: (site) => {
    const tower = place(site, lighthouse, TOWER);
    place(site, keepersHut, HUT.at, HUT.ry);
    let on = burning(site.world), flicker = 1;
    // Eine Kerze braucht kein Netz.
    const candle = site.lamp({ x: TOWER[0], z: TOWER[2], r: 17, color: 0xffb964, power: 0.8, q: -1, on: () => (on ? 1 : 0) });
    return {
      update: (w) => {
        on = burning(w);
        flicker = 1 + 0.05 * Math.sin(w.time * 7.3) + 0.04 * Math.sin(w.time * 11.9 + 1);
        candle.power = 0.8 * flicker;
        tower.pose({ turn: on ? ((w.time / ROUND) % 1) * TAU : 0, lit: on, flicker, basket: Math.min(1, basket(w.hour)) });
      },
    };
  },
};
