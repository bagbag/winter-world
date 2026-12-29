import { griff } from '../../../sim/griffe.ts';
import type { Draw, Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { KARTEN, RUHE, advance, wetteramt } from './index.ts';
import { LAGE } from './masse.ts';
import { schreibFest, schreibNah, schreiblicht } from './schreibzimmer.ts';
import { getippt } from './zustand.ts';
import { stube } from './stube.ts';
import { kurbelt, vorhersage } from './dienst.ts';

export const scene: Scene = {
  build: (site) => {
    const [x, y, z] = LAGE;
    const built = wetteramt.map((b) => {
      const at = [x + b.at[0], y + b.at[1], z + b.at[2]] as const, ry = b.ry ?? 0;
      if (b.model !== stube) return place(site, b.model, at, ry);
      const licht = site.interior({ ...schreiblicht, at, ry }), hier = (draw: Draw): Draw => licht((g) => g.at(...at, ry, () => draw(g)));
      hier(schreibFest)(site.g);
      site.near(at[0], at[2], hier(schreibNah), { seen: before(at, ry) });
      return place(site, { ...stube, parts: stube.parts.map((p) => (p.name === 'koffer' ? { ...p, draw: licht(p.draw) } : p)) }, at, ry);
    });
    let s = { ...RUHE, jetzt: KARTEN.indexOf(site.world.weather.kind), nachher: KARTEN.indexOf(vorhersage(site.world.stamp)) };
    return {
      update: (w, dt, eye) => {
        s = advance(s, w.weather, { vorhersage: vorhersage(w.stamp), kurbelt: kurbelt(w), gekraenkt: false, fort: false }, dt);
        const zeigt = getippt(s, griff(w, 'ding:wetterhäuschen'), w.time, eye.calm);
        for (const b of built) b.pose(zeigt);
      },
    };
  },
};
