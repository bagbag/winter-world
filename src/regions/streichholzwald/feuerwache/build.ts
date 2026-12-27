import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { between } from '../../shots.ts';
import { warnschild } from '../kleinteile.ts';
import { feuerwache } from './feuerwache.ts';
import { WACHE } from './plan.ts';

/** Zu jeder vollen Stunde im Dienst (6 bis 22 Uhr) läutet es kurz. */
const laeuten = (w: World): number => {
  const m = w.hour % 1;
  return between(w, 5.9, 22.5) ? smooth(0, 0.03, m) * smooth(0.2, 0.08, m) : 0;
};

export const scene: Scene = {
  build: (site) => {
    const wache = place(site, feuerwache, WACHE), [x, y, z] = WACHE;
    site.near(x + 0.6, z + 3.5, (g) => g.at(x + 0.6, y, z + 3.5, 0.15, () => warnschild(g, 'drache')));
    return {
      update: (w) => {
        const wind = 0.02 + w.weather.wind * 0.12;
        wache.pose({ bell: Math.sin(w.time * 5.2) * 0.5 * laeuten(w) + Math.sin(w.time * 1.1) * wind * 0.3, sway: Math.sin(w.time * 1.7) * wind });
      },
    };
  },
};
