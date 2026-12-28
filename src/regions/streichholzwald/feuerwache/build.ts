import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { warnschild } from '../kleinteile.ts';
import { feuerwache } from './feuerwache.ts';
import { eimerFort, glocke } from './life.ts';
import { WACHE } from './plan.ts';

/** Löschke läutet, nicht die Uhr. Die Glocke kommt langsam in Schwung und schwingt danach aus. */
const laeuten = (w: World): number => {
  const { von, bis } = glocke(w);
  return smooth(0, 0.8, w.time - von) * (1 - smooth(0, 2.5, w.time - bis));
};

export const scene: Scene = {
  build: (site) => {
    const wache = place(site, feuerwache, WACHE), [x, y, z] = WACHE;
    site.near(x + 0.6, z + 3.5, (g) => g.at(x + 0.6, y, z + 3.5, 0.15, () => warnschild(g, 'drache')));
    return {
      update: (w) => {
        const wind = 0.02 + w.weather.wind * 0.12;
        wache.pose({ bell: Math.sin(w.time * 5.2) * 0.5 * laeuten(w) + Math.sin(w.time * 1.1) * wind * 0.3, sway: Math.sin(w.time * 1.7) * wind, bucket: !eimerFort(w) });
      },
    };
  },
};
