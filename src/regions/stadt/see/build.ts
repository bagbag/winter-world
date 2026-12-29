import * as THREE from 'three';
import { deep, whale } from '../../../view/ground.ts';
import { LAKE } from '../../../world/layout.ts';
import type { Draw, Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { anglerSpot } from './angler.ts';
import { createIce, models, rooms, stateOf } from './index.ts';

export const scene: Scene = {
  build: (site) => {
    const group = new THREE.Group(), ice = createIce({ whale, deep });
    group.add(ice.mesh);
    const placed = models.map((q) => {
      // Ansgars Laternen brennen mit Petroleum, auch bei Stromausfall
      const own = q.model === anglerSpot, p = place(site, own ? { ...q.model, lamps: [] } : q.model, [q.x, q.y, q.z], q.ry);
      if (own) for (const l of q.model.lamps) site.lamp({ x: q.x + l.x, z: q.z + l.z, r: l.r, color: l.color, power: l.power, q: -1 });
      if (q.model.parts.length) group.add(p.group);
      return p;
    });
    for (const { at, ry, plan, shell, gear } of rooms) {
      const stube = site.interior({ ...plan, at, ry }), here = (draw: Draw): Draw => stube((g) => g.at(...at, ry, () => draw(g)));
      here(shell)(site.g);
      site.near(at[0], at[2], here(gear), { seen: before(at, ry) });
    }
    return {
      group,
      update: (w, _dt, eye) => {
        const s = stateOf(w, eye.calm);
        for (const p of placed) p.pose(s);
        ice.state.wear.value = s.wear;
        // Etwas Großes unter dem Eis
        deep.value = w.events.deep;
        const a = w.time * 0.085;
        whale.value.set(LAKE.x + Math.cos(a) * 10.5, LAKE.z + Math.sin(a) * 5.6, Math.atan2(Math.cos(a) * 5.6, -Math.sin(a) * 10.5), 0);
      },
    };
  },
};
