import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { KARTEN, RUHE, advance, wetteramt } from './index.ts';
import { LAGE } from './masse.ts';
import { kurbelt, vorhersage } from './dienst.ts';

export const scene: Scene = {
  build: (site) => {
    const [x, y, z] = LAGE;
    const built = wetteramt.map((b) => place(site, b.model, [x + b.at[0], y + b.at[1], z + b.at[2]], b.ry));
    let s = { ...RUHE, jetzt: KARTEN.indexOf(site.world.weather.kind), nachher: KARTEN.indexOf(vorhersage(site.world.stamp)) };
    return {
      update: (w, dt) => {
        s = advance(s, w.weather, { vorhersage: vorhersage(w.stamp), kurbelt: kurbelt(w), gekraenkt: false, fort: false }, dt);
        for (const b of built) b.pose(s);
      },
    };
  },
};
