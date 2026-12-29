import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import { HEBT, RAND, SITZT, fahrt, löscherSeit } from '../../../sim/loeschen/kerzenloescher.ts';
import type { World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { warnschild } from '../kleinteile.ts';
import { GLIEDER, MAST, STAB, feuerwache, stab } from './feuerwache.ts';
import { eimerFort, glockenschwung } from './life.ts';
import { WACHE } from './plan.ts';

/** Ein Ruck am Seil, `t` Sekunden danach, federt aus. */
const ruck = (t: number): number => 0.75 * Math.sin(Math.min(1, t / 0.45) * Math.PI) + 0.25 * Math.sin(t * 9) * (1 - smooth(0.3, 1.8, t));
/** Bei jedem Läuten schaukelt der Eimer mit, beim dritten Mal schlägt er zwei Purzelbäume. */
const eimerschwung = (w: World, calm: boolean): number => griff(w, 'ding:feuerglocke').tipps.reduce((s, q) => { const t = w.time - q.zeit; return s + (!calm && q.nr % 3 === 0 ? 4 * Math.PI * smooth(0, 1.7, t) : 0) + 0.7 * (calm ? 0.2 : 1) * Math.sin(t * 7) * (1 - smooth(0.4, 3, t)); }, 0);

/** So hoch über seinem Rand greift die Schere an seinem Stiel. Dort hängt er und pendelt. */
const GREIFT = 6;

export const scene: Scene = {
  build: (site) => {
    const wache = place(site, feuerwache, WACHE), [x, y, z] = WACHE;
    site.near(x + 0.6, z + 3.5, (g) => g.at(x + 0.6, y, z + 3.5, 0.15, () => warnschild(g, 'drache')));
    // Die Nürnberger Schere zwischen Mast und Kerzenlöscher: je Glied zwei gekreuzte Stäbe
    const stäbe = Array.from({ length: 2 * GLIEDER }, () => site.part(stab));
    wache.group.add(...stäbe);
    const spreizt = (f: { readonly x: number; readonly y: number; readonly z: number }): void => {
      const dx = f.x - MAST[0], dy = f.y + RAND + GREIFT - MAST[1], dz = f.z - MAST[2], eben = Math.hypot(dx, dz), je = Math.hypot(eben, dy) / GLIEDER;
      const ry = Math.atan2(-dz, dx), neigt = Math.atan2(dy, eben), auf = Math.acos(Math.min(1, je / STAB));
      stäbe.forEach((o, n) => {
        const u = ((n >> 1) + 0.5) / GLIEDER, s = n % 2 ? 1 : -1;
        o.position.set(MAST[0] + dx * u + (s * 0.035 * dz) / eben, MAST[1] + dy * u, MAST[2] + dz * u - (s * 0.035 * dx) / eben);
        o.rotation.set(0, ry, neigt + s * auf);
      });
    };
    let daheim = false;
    return {
      update: (w, _dt, eye) => {
        const wind = 0.02 + w.weather.wind * 0.12;
        const seit = löscherSeit(w), f = fahrt(seit, eye.calm), pendelt = eye.calm || !(seit > 0.3 && seit < Infinity) ? 0 : seit > SITZT && seit < HEBT ? 0.1 * Math.sin((seit - SITZT) * 16) * Math.exp(-(seit - SITZT) * 4) : 0.07 * Math.sin(seit * 4.4) * smooth(0.3, 1, seit) * (1 - smooth(9.6, 10.8, seit));
        // Auf dem Turm rührt sich nichts, dort genügt einmal.
        if (seit < Infinity || !daheim) spreizt(f);
        daheim = seit === Infinity;
        wache.pose({ fort: { x: f.x + GREIFT * Math.sin(pendelt), y: f.y, z: f.z - GREIFT * Math.sin(pendelt * 0.6), rx: pendelt * 0.6, rz: pendelt }, bell: glockenschwung(w) + Math.sin(w.time * 1.1) * wind * 0.3, sway: Math.sin(w.time * 1.7) * wind + eimerschwung(w, eye.calm), bucket: !eimerFort(w), zug: Math.min(1, griff(w, 'ding:feuerglocke').tipps.reduce((s, q) => s + ruck(w.time - q.zeit), 0)) * (eye.calm ? 0.4 : 1) });
      },
    };
  },
};
