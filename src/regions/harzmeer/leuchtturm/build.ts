import { TAU } from '../../../core/math.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { basket, burning } from './dienst.ts';
import { keepersHut, lighthouse } from './lighthouse.ts';
import { HUT, TOWER } from './masse.ts';

/** Sekunden je Umdrehung des Spiegels */
const ROUND = 20;

export const scene: Scene = {
  build: (site) => {
    const tower = place(site, lighthouse, TOWER);
    place(site, keepersHut, HUT.at, HUT.ry, 'wärterhaus');
    let on = burning(site.world), flicker = 1;
    // Eine Kerze braucht kein Netz.
    const candle = site.lamp({ x: TOWER[0], z: TOWER[2], r: 17, color: 0xffb964, power: 0.8, q: -1, on: () => (on ? 1 : 0) });
    return {
      update: (w) => {
        on = burning(w);
        flicker = 1 + 0.05 * Math.sin(w.time * 7.3) + 0.04 * Math.sin(w.time * 11.9 + 1);
        candle.power = 0.8 * flicker;
        tower.pose({ turn: on ? ((w.time / ROUND) % 1) * TAU : 0, lit: on, flicker, basket: basket(w.hour) });
      },
    };
  },
};
