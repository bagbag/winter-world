import type { XZ } from '../../../core/path.ts';
import { griff } from '../../../sim/griffe.ts';
import { eis as imWasser } from '../../../view/wasser.ts';
import { SEA } from '../../../world/table/shapes.ts';
import type { Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { NACHTLICHT, SPRITZT, WURZEL, eisberg, krone, spritzt, stiel, umrissEis } from './eisberg.ts';
import { RAHMEN, eisfeld } from './eisfeld.ts';
import { BERG, EIS, SCHOLLEN, STIEL, amBerg } from './masse.ts';
import { pinguin } from './pinguin.ts';
import { MUTLOS, SPRITZER, PINGUINE, ZAHL, brettbiegung, pinguine, spritzer } from './schlange.ts';
import { schollen, umriss } from './scholle.ts';

const { at: [bx, by, bz], ry: dreh } = BERG;
export const scene: Scene = {
  build: (site) => {
    const eis = SCHOLLEN.map(({ x, z, r, form, ry }) => {
      const o = site.part(schollen[form]!);
      o.position.set(x, SEA.level, z);
      o.rotation.order = 'YXZ';
      // Große liegen dicker im Wasser.
      o.scale.set(r, 0.75 + r * 0.25, r);
      return { o, r, ry };
    });
    site.g.at(bx, by, bz, dreh, () => eisberg.base(site.g));
    site.near(bx, bz, (g) => g.at(bx, by, bz, dreh, () => eisberg.detail(g)));
    let abend = 0;
    const [nx, nz] = amBerg(NACHTLICHT[0], NACHTLICHT[2]), brett = site.part(stiel), [wx, wz] = amBerg(WURZEL[0], WURZEL[2]);
    site.lamp({ x: nx, z: nz, r: 9, color: 0xffb964, power: 0.75, q: -1, on: () => abend });
    brett.position.set(wx, by + WURZEL[1], wz);
    brett.rotation.order = 'YXZ';
    const schar = Array.from({ length: ZAHL }, (_, i) => place(site, pinguin(i, i === MUTLOS), BERG.at));
    const kronen = Array.from({ length: SPRITZER }, () => site.part(krone));
    // Vom Eisberg nur, was aus dem Wasser schaut
    imWasser.karte.value = eisfeld([
      ...SCHOLLEN.map(({ x, z, r, form, ry }) => { const c = Math.cos(ry), s = Math.sin(ry); return umriss(form).map(([u, v]): XZ => [x + r * (u * c + v * s), z + r * (v * c - u * s)]); }),
      umrissEis.filter(([x]) => x > -5.4).map(([u, v]) => amBerg(u, v)),
    ]);
    imWasser.rahmen.value.copy(RAHMEN);
    return {
      update: (w, _dt, eye) => {
        abend = dusk(w);
        const stark = (eye.calm ? 0.4 : 1) * (1 + 1.6 * w.weather.wind);
        eis.forEach(({ o, r, ry }, i) => {
          const t = w.time * (0.9 - r * 0.08) + i * 1.7, k = (stark * 0.045) / Math.sqrt(r);
          o.position.y = SEA.level + 0.03 * stark * Math.sin(t);
          o.rotation.set(k * Math.sin(t * 0.83 + 1), ry + 0.05 * Math.sin(t * 0.31), k * Math.cos(t * 0.71));
        });
        pinguine(w, griff(w, PINGUINE).tipps, eye.calm).forEach((p, i) => {
          const { group, pose } = schar[i]!, [x, z] = amBerg(p.at[0], p.at[2]);
          group.position.set(x, by + p.at[1], z);
          group.rotation.set(0, dreh + p.ry, 0);
          pose(p);
        });
        brett.rotation.set(0, dreh, EIS.neigung + brettbiegung(w) / (STIEL.bis - STIEL.von));
        const nass = spritzer(w, SPRITZT);
        kronen.forEach((o, i) => {
          const s = nass[i];
          o.visible = s !== undefined;
          if (s) o.position.set(s.x, SEA.level - 0.05, s.z), o.scale.set(0.7 + s.alter * 1.3, 0.05 + 1.5 * s.stark * spritzt(s.alter), 0.7 + s.alter * 1.3);
        });
      },
    };
  },
};
