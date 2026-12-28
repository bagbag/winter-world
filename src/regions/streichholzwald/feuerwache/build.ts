import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { warnschild } from '../kleinteile.ts';
import { feuerwache } from './feuerwache.ts';
import { eimerFort, glockenschwung } from './life.ts';
import { WACHE } from './plan.ts';

/** Ein Ruck am Seil, `t` Sekunden danach, federt aus. */
const ruck = (t: number): number => 0.75 * Math.sin(Math.min(1, t / 0.45) * Math.PI) + 0.25 * Math.sin(t * 9) * (1 - smooth(0.3, 1.8, t));
/** Bei jedem Läuten schaukelt der Eimer mit, beim dritten Mal schlägt er zwei Purzelbäume. */
const eimerschwung = (w: World, calm: boolean): number => griff(w, 'ding:feuerglocke').tipps.reduce((s, q) => { const t = w.time - q.zeit; return s + (!calm && q.nr % 3 === 0 ? 4 * Math.PI * smooth(0, 1.7, t) : 0) + 0.7 * (calm ? 0.2 : 1) * Math.sin(t * 7) * (1 - smooth(0.4, 3, t)); }, 0);

export const scene: Scene = {
  build: (site) => {
    const wache = place(site, feuerwache, WACHE), [x, y, z] = WACHE;
    site.near(x + 0.6, z + 3.5, (g) => g.at(x + 0.6, y, z + 3.5, 0.15, () => warnschild(g, 'drache')));
    return {
      update: (w, _dt, eye) => {
        const wind = 0.02 + w.weather.wind * 0.12;
        wache.pose({ bell: glockenschwung(w) + Math.sin(w.time * 1.1) * wind * 0.3, sway: Math.sin(w.time * 1.7) * wind + eimerschwung(w, eye.calm), bucket: !eimerFort(w), zug: Math.min(1, griff(w, 'ding:feuerglocke').tipps.reduce((s, q) => s + ruck(w.time - q.zeit), 0)) * (eye.calm ? 0.4 : 1) });
      },
    };
  },
};
