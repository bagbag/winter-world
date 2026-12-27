import type { Level, Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { between } from '../../shots.ts';
import { warnschild } from '../kleinteile.ts';
import { gasthof } from './gasthof.ts';
import { GASTHOF } from './plan.ts';

/** Kühl macht um zehn auf und bleibt bis nach dem letzten Gast. */
const offen: Level = (w) => (between(w, 10, 23.4) ? dusk(w) : 0);

export const scene: Scene = {
  build: (site) => {
    const haus = place(site, gasthof, GASTHOF, 0, offen), [x, y, z] = GASTHOF;
    site.near(x + 4.8, z + 7, (g) => g.at(x + 4.8, y, z + 7, -0.2, () => warnschild(g, 'kerze')));
    return { update: (w) => haus.pose({ swing: Math.sin(w.time * 1.3) * (0.03 + w.weather.wind * 0.22) }) };
  },
};
