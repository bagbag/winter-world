import * as THREE from 'three';
import { griff } from '../../../sim/griffe.ts';
import { Geo } from '../../../view/geo.ts';
import type { Lamp } from '../../../view/lightmap.ts';
import { paint } from '../../../view/material.ts';
import type { Draw, Scene, Site } from '../../contract.ts';
import { setPose, type Part } from '../../model.ts';
import { before, place } from '../../place.ts';
import { BALG, toTable } from '../lage.ts';
import { kaminbild } from './kaminbild.ts';
import { placements, werk, type Placed, type Werk } from './index.ts';


type Glow = { readonly part: Part; readonly mesh: THREE.Mesh; readonly material: THREE.MeshStandardMaterial };
/** Feuer hat je Teil ein eigenes Material, dessen Farbe es stufenlos dimmt. Im gemeinsamen Netz der bewegten Teile geht das nicht. */
function fire(site: Site, part: Part): Glow {
  const g = new Geo(), material = paint({ snow: false });
  g.q = site.q;
  part.draw(g);
  return { part, material, mesh: g.mesh(material, false) };
}

function put(site: Site, p: Placed, first: Werk): { group: THREE.Group | null; update(w: Werk, schein: number): void } {
  const { raum } = p, hot = p.bright?.(first) ?? {}, level = p.lampLevel?.(first) ?? [];
  let { model } = p, now = first;
  if (raum) {
    const plan = raum.plan(() => now), stube = site.interior({ ...plan, at: p.at, ry: p.ry + (plan.ry ?? 0) }), hier = (d: Draw): Draw => stube((g) => g.at(...p.at, p.ry, () => d(g)));
    hier(raum.fest)(site.g);
    site.near(p.at[0], p.at[2], hier(raum.nah), { seen: before(p.at, p.ry) });
    model = { ...model, parts: model.parts.map((q) => (raum.bewegt.includes(q.name) ? { ...q, draw: stube(q.draw) } : q)) };
  }
  const placed = place<Werk>(site, { ...model, pose: p.pose, parts: model.parts.filter((q) => !(q.name in hot)), lamps: model.lamps.filter((_, i) => (level[i] ?? null) === null) }, p.at, p.ry, p.home);
  const glows = model.parts.filter((q) => q.name in hot).map((q) => fire(site, q)), lamps: (readonly [i: number, lamp: Lamp, power: number])[] = [];
  for (const f of glows) placed.group.add(f.mesh);
  // Feuerschein folgt der Glut, Tag und Nacht und ohne Netz.
  model.lamps.forEach((l, i) => {
    if ((level[i] ?? null) === null) return;
    const [x, z] = toTable({ x: p.at[0], z: p.at[2], ry: p.ry }, l.x, l.z);
    lamps.push([i, site.lamp({ x, z, r: l.r, color: l.color, power: l.power, q: -1, on: () => 1 }), l.power]);
  });
  return {
    group: glows.length ? placed.group : null,
    update: (w, schein) => {
      now = w;
      placed.pose(w);
      if (!glows.length) return;
      const poses = p.pose(w), bright = p.bright!(w), power = p.lampLevel!(w);
      for (const f of glows) {
        setPose(f.mesh, f.part, poses[f.part.name]);
        f.material.color.setScalar(bright[f.part.name]! * schein);
      }
      for (const [i, lamp, full] of lamps) lamp.power = full * power[i]! * schein;
    },
  };
}
/** Der Große Ofen mit Werkshof, Thermometerturm und Werkssiedlung am Tisch */
export const scene: Scene = {
  build: (site) => {
    const group = new THREE.Group(), first = werk(site.world), all = placements.map((p) => put(site, p, first));
    for (const p of all) if (p.group) group.add(p.group);
    const singt = kaminbild(site);
    group.add(singt.group);
    // Funken, die beim dritten Stoß aus der Düse herausfliegen
    const funken = Array.from({ length: 12 }, (_, i) => site.part((g) => { g.ball(0.16 + (i % 3) * 0.06, 0, 0, 0, i % 2 ? 0xffb040 : 0xff7a2a, { glow: -3.2, snow: 0 }, 6); })), [qx, qz] = toTable(BALG, 4.6, 0);
    return {
      group,
      update: (w, _dt, eye) => {
        const wurf = griff(w, 'ding:blasebalg').tipps.findLast((q) => q.nr % 3 === 0), t = wurf && !eye.calm ? w.time - wurf.zeit - 0.12 : -1;
        funken.forEach((o, i) => {
          const u = t - i * 0.03, a = i * 2.4;
          o.visible = u > 0 && u < 1.5;
          if (o.visible) o.position.set(qx + Math.sin(a) * u * 2.6, BALG.y + 3.6 + (5.5 + (i % 4)) * u - 5.4 * u * u, qz + Math.cos(a) * u * 2.6);
        });
        singt.update(w, eye);
        const now = werk(w, eye.calm);
        // Nachts brennt er ohnehin voll. Wer pumpt, soll es trotzdem sehen.
        const schein = 1 + 0.8 * griff(w, 'ding:blasebalg').schwung;
        for (const p of all) p.update(now, schein);
      },
    };
  },
};
