import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { floorAt, houses } from '../../../world/layout.ts';

/** Neben und vor der Tür, dort stand das Päckchen. In der Tür selbst gehen die Bewohner ein und aus. */
const NEBEN = 0.6, VOR = 0.85;
/** Danach wiederholt sich, was das Kind tut: hüpfen, winken, sein Geschenk anschauen */
const RUNDE = 13;

/** Das Kind, das sein Geschenk vor der Tür findet. Es gehört nur zum Bild; wann es draußen ist, sagt `sim/wunsch.ts`. */
export function freude(): { readonly figur: Folk; update(w: World): void } {
  const f: Folk = { x: 0, y: 0, z: 0, heading: 0, phase: 0, size: 0.72, coat: 0.13, hat: 0.02, pose: 'steh', hold: '', carry: false, alpha: 0, name: '', kind: 'kind' };
  return {
    figur: f,
    update: (w) => {
      const { daheim: d, draußen: k } = w.workshop.wunsch;
      f.alpha = d ? smooth(0, 0.25, k) : 0;
      if (!d || !f.alpha) return;
      const h = houses[d.house]!, c = Math.cos(h.ry), n = Math.sin(h.ry), geht = smooth(0.1, 1, k), t = w.time - d.at, quer = lerp(0.05, NEBEN, clamp(geht * 1.6 - 0.6)), vor = lerp(-0.15, VOR, geht);
      f.x = h.door[0] + c * quer + n * vor;
      f.z = h.door[1] - n * quer + c * vor;
      f.y = Math.max(h.y, floorAt(f.x, f.z));
      const zu = h.ry - 1.25, los = t < 9 ? t : ((t - 9) % RUNDE) + 9;
      f.pose = k < 1 ? 'geh' : los < 9 ? 'jubel' : los < 14 ? 'wink' : los < 18 ? 'lach' : 'klatscht';
      f.phase = w.time * 7;
      f.heading = k < 1 ? h.ry : los < 5 ? lerp(h.ry, zu, smooth(3, 3.5, los)) : los < 14 ? lerp(zu, h.ry, t < 9 ? smooth(5, 5.6, los) : 1) : lerp(h.ry, zu, smooth(14, 14.6, los) * (1 - smooth(21.4, 22, los)));
    },
  };
}
