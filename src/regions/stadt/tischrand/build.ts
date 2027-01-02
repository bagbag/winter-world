import * as THREE from 'three';
import { TAU, smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import { SNOWMAN, TWEEZERS, heightAt } from '../../../world/layout.ts';
import { trägtSchal } from '../../../sim/stories/schal.ts';
import { Geo } from '../../../view/geo.ts';
import { matMoving } from '../../../view/material.ts';
import { outfitOf } from '../../../view/folk/outfit.ts';
import { hatOf } from '../../../view/folk/wardrobe.ts';
import { FLIGHT, type Person } from '../../../sim/people.ts';
import type { Scene } from '../../contract.ts';
import { amDing, amSchneemann } from './schal.ts';
import { fuß, größe, hut } from '../../../sim/schneemann.ts';
import { schneebau } from './schneebau.ts';
import { HUT, snowman, zylinder } from './schneemann.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    /* Pinzette als Denkmal */
    const [px, pz] = TWEEZERS;
    const steel = 0xb9c2cb;
    g.ball(0.8, px, 0.05, pz, 0xe6edf6, { sy: 0.4, snow: 0.5 });
    // Die Schenkel hängen oben am Bügel: So kann es schnappen.
    const OBEN = 9.4, bein = [-1, 1].map((s) => site.part((q) => {
      q.snow = 0.5;
      q.at(0, -OBEN, 0, 0, () => {
        q.alsGanzes(0.55, () => {
          q.beam([s * 0.12, -0.3, 0], [s * 0.72, 4.6, 0], 0.16, steel);
          q.beam([s * 0.72, 4.6, 0], [s * 0.2, 9.4, 0], 0.19, steel);
        });
        for (let i = 0; i < 6; i++) q.box(0.1, 0.09, 0.5, s * (0.74 + i * 0.01) + s * 0.1, 3 + i * 0.26, 0, 0x8c969f, { rz: -s * 0.1 });
        q.box(0.14, 9.6, 0.5, s * 0.5, 0, 0, steel, { rz: s * 0.012, sy: 0.02 });
      });
      q.snow = 1;
    })), großes = site.part((q) => { q.box(0.75, 0.6, 0.5, 0, 9.1, 0, steel, { snow: 0.5 }); });
    for (const o of bein) { o.position.y = OBEN; großes.add(o); }
    großes.position.set(px, 0, pz);
    großes.rotation.order = 'YXZ';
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

    // Laterne aus Schneebällen, mit einer Kerze darin: Abends sieht man, wer vor dem Schneemann steht.
    const [lx, lz] = [SNOWMAN[0] - 2.45, SNOWMAN[1] + 0.9], ly = heightAt(lx, lz);
    for (const [n, r, y] of [[8, 0.3, 0.07], [7, 0.24, 0.2], [5, 0.17, 0.32], [3, 0.09, 0.43]] as const)
      for (let i = 0; i < n; i++) g.ball(0.085, lx + Math.cos(((i + y * 5) / n) * TAU) * r, ly + y, lz + Math.sin(((i + y * 5) / n) * TAU) * r, 0xf2f6fc, {}, 8);
    g.ball(0.13, lx, ly + 0.2, lz, 0xffa24a, { glow: 1.1, snow: 0, sy: 1.5 }, 8);
    site.lamp({ x: SNOWMAN[0] - 0.4, z: SNOWMAN[1] + 2.4, r: 6.2, color: 0xffb060, power: 0.8, q: -1 });

    const bauen = schneebau(site), man = snowman();
    man.rotation.y = -0.15;
    const krone = zylinder();
    man.add(krone);
    // Eigenes Netz, weil es am Schneemann mitwächst
    const wool = new Geo(), ding = site.part(amDing);
    amSchneemann(wool);
    const schal = wool.mesh(matMoving);
    man.add(schal);
    großes.add(ding);
    // Der geliehene Hut wächst nicht mit: Er bleibt so groß, wie er seinem Besitzer passt.
    const group = new THREE.Group(), lent = new THREE.Mesh(hatOf(outfitOf(site.world.people.eilig.name)), matMoving);
    lent.castShadow = lent.receiveShadow = true;
    group.add(man, lent);
    let owner: Person | null = null;
    return {
      group,
      update: (w, _dt, eye) => {
        bauen(w, eye.calm);
        const { tipps } = griff(w, 'ding:großesding'), ruhe = eye.calm ? 0.3 : 1;
        let zittern = 0, auf = 0, hoch = 0, dreh = 0;
        for (const q of tipps) {
          const t = w.time - q.zeit;
          zittern += Math.sin(t * 26) * (1 - smooth(0.2, 2, t));
          if (q.nr > 1) auf += smooth(0, 0.22, t) * (1 - smooth(0.28, 0.36, t)) + smooth(0.45, 0.6, t) * (1 - smooth(0.66, 0.74, t));
          if (q.nr % 3 || eye.calm) continue;
          const u = Math.min(1, t / 0.95);
          hoch += 4 * u * (1 - u);
          dreh += Math.PI * 2 * smooth(0, 1, u);
        }
        großes.position.y = 1.7 * Math.min(1, hoch);
        großes.rotation.set(0.018 * zittern * ruhe, -0.35 + dreh, 0.05 * zittern * ruhe);
        // Mit Schal um die Beine schnappt es nur ein bisschen.
        bein.forEach((o, i) => void (o.rotation.z = (i ? 1 : -1) * Math.min(1, auf) * ruhe * (trägtSchal(w, 'pinzette') ? 0.03 : 0.15)));
        schal.visible = trägtSchal(w, 'schneemann');
        ding.visible = trägtSchal(w, 'pinzette');
        const k = größe(w), steht = fuß(w), h = hut(w, eye.calm);
        man.position.set(steht.x, steht.y, steht.z);
        man.rotation.z = h.wackelt;
        man.scale.setScalar(k);
        krone.position.set(h.x, HUT + h.y, h.z);
        krone.rotation.set(h.rx, h.ry, h.rz);
        const hat = w.people.hat;
        lent.visible = !!hat;
        if (!hat) return;
        const p = hat.p;
        if (owner !== p) {
          owner = p;
          lent.geometry.dispose();
          lent.geometry = hatOf(outfitOf(p.name, { kid: p.kind === 'kind', coat: p.coat, hat: p.hat }));
        }
        // 0 auf dem Kopf des Besitzers, 1 auf dem Zylinder; dazwischen im Bogen
        const t = hat.down !== null ? 1 - (w.time - hat.down) / FLIGHT : hat.up !== null ? (w.time - hat.up) / FLIGHT : 1, u = Math.min(1, Math.max(0, t));
        const top = man.position.y + (2.56 + h.y) * k + 0.06 * p.size, head = p.y + 1.076 * p.size;
        lent.position.set(p.x + (SNOWMAN[0] - p.x) * u, head + (top - head) * u + Math.sin(u * Math.PI) * 0.7, p.z + (SNOWMAN[1] - p.z) * u);
        lent.rotation.set(0, (1 - u) * 9 - 0.15, 0.2 * u);
        lent.scale.setScalar(p.size);
      },
    };
  },
};
