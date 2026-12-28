import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { GLOCKE, GLOCKE_H, KLASSE, LAGE, P, RIESE } from './masse.ts';
import { glocke, riese, schueler, schule } from './schule.ts';

export const scene: Scene = {
  build: (site) => {
    const { x, y, z, ry } = LAGE;
    place(site, schule, [x, y, z], ry);
    const klasse = [...KLASSE, RIESE].map((b) => { const [a, c] = P(b.u, b.v), o = site.part((g) => (b === RIESE ? riese(g) : schueler(g, b))); return { b, o, a, c, h: heightAt(a, c) }; });
    const läute = site.part(glocke), [gx, gz] = P(GLOCKE[0], GLOCKE[1] + 0.42);
    läute.position.set(gx, y + GLOCKE_H + 0.3, gz);
    return {
      update: (w, _dt, eye) => {
        const g = griff(w, 'ding:schulglocke'), k = eye.calm ? 0 : 1, nachts = w.hour < 6.5 || w.hour > 20.5;
        läute.rotation.set(0.7 * g.schwung * Math.sin(w.time * 11), 0, 0);
        // Erst strammstehen, zum Schluss sinken alle wieder zusammen.
        const stramm = smooth(0.1, 0.45, g.seit) * (1 - smooth(5.5, 7.5, g.seit));
        klasse.forEach(({ b, o, a, c, h }, i) => {
          const seit = g.seit - 0.1 - (i % 4) * 0.07, hopp = seit > 0 && seit < 0.45 && b !== RIESE ? Math.sin((seit / 0.45) * Math.PI) * 0.28 * k : 0;
          const müde = nachts ? 1.5 : 1, wiege = 0.035 * Math.sin(w.time * (0.7 + (i % 5) * 0.12) + i * 1.9) * (b === RIESE ? 0.3 : 1);
          o.position.set(a, h + hopp, c);
          // Der Verkehrte dreht sich beim Läuten schnell um, danach siegt wieder die Neugier.
          o.rotation.set(b.schief[0] * müde * (1 - stramm), b.verkehrt ? Math.PI * (1 - stramm) : b.schief[1] * (1 - stramm), (b.schief[1] * müde + wiege) * (1 - stramm), 'YXZ');
        });
      },
    };
  },
};
