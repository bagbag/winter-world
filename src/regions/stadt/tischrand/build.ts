import { TAU } from '../../../core/math.ts';
import { SNOWMAN, TWEEZERS, heightAt } from '../../../world/layout.ts';
import { trägtSchal } from '../../../sim/stories/schal.ts';
import { Geo } from '../../../view/geo.ts';
import { matMoving } from '../../../view/material.ts';
import type { Scene } from '../../contract.ts';
import { amDing, amSchneemann } from './schal.ts';
import { snowman } from './schneemann.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    /* Pinzette als Denkmal */
    const [px, pz] = TWEEZERS;
    const steel = 0xb9c2cb;
    g.snow = 0.5;
    g.at(px, 0, pz, -0.35, () => {
      for (const s of [-1, 1]) {
        g.beam([s * 0.12, -0.3, 0], [s * 0.72, 4.6, 0], 0.16, steel);
        g.beam([s * 0.72, 4.6, 0], [s * 0.2, 9.4, 0], 0.19, steel);
        for (let i = 0; i < 6; i++) g.box(0.1, 0.09, 0.5, s * (0.74 + i * 0.01) + s * 0.1, 3 + i * 0.26, 0, 0x8c969f, { rz: -s * 0.1 });
        g.box(0.14, 9.6, 0.5, s * 0.5, 0, 0, steel, { rz: s * 0.012, sy: 0.02 });
      }
      g.box(0.75, 0.6, 0.5, 0, 9.1, 0, steel);
      g.ball(0.8, 0, 0.05, 0, 0xe6edf6, { sy: 0.4 });
    });
    g.snow = 1;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, R = 2.3;
      const p = [px + Math.cos(a) * R, 0.72, pz + Math.sin(a) * R], q = [px + Math.cos(b) * R, 0.72, pz + Math.sin(b) * R], m = [(p[0]! + q[0]!) / 2, 0.52, (p[2]! + q[2]!) / 2];
      g.cyl(0.05, 0.07, 0.8, p[0]!, 0, p[2]!, 0xe2b64c, {}, 6);
      g.beam(p, m, 0.035, 0xa8242c, { snow: 0 });
      g.beam(m, q, 0.035, 0xa8242c, { snow: 0 });
    }
    site.sign({ text: 'DAS GROSSE DING\nHerkunft unbekannt. Nicht anfassen.', w: 2.6, h: 0.7, o: { bg: '#5a4a2a', px: 150 }, at: [px + 3.4, 0.95, pz + 1.7], ry: 0, rx: -0.35 });
    g.box(2.7, 0.8, 0.06, px + 3.4, 0.55, pz + 1.63, 0x4a3a22, { rx: -0.35, snow: 0.3 });
    for (const s of [-1, 1]) g.cyl(0.05, 0.05, 0.7, px + 3.4 + s, 0, pz + 1.6, 0x4a3a22, {}, 5);
    site.lamp({ x: px, z: pz, r: 5.4, color: 0xcfe0ff, power: 0.8 });

    const man = snowman();
    man.rotation.y = -0.15;
    // Eigenes Netz, weil es am Schneemann mitwächst
    const wool = new Geo(), ding = site.part(amDing);
    amSchneemann(wool);
    const schal = wool.mesh(matMoving);
    man.add(schal);
    ding.position.set(px, 0, pz);
    ding.rotation.y = -0.35;
    return {
      group: man,
      update: (w) => {
        schal.visible = trägtSchal(w, 'schneemann');
        ding.visible = trägtSchal(w, 'pinzette');
        const k = 0.35 + w.people.snowman * 2.3;
        man.position.set(SNOWMAN[0], heightAt(...SNOWMAN) - 0.08 * k, SNOWMAN[1]);
        man.scale.setScalar(k);
      },
    };
  },
};
