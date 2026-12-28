import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import type { Lamp } from '../../../view/lightmap.ts';
import { paint } from '../../../view/material.ts';
import type { Draw, Scene, Site } from '../../contract.ts';
import { setPose, type Part } from '../../model.ts';
import { before, place } from '../../place.ts';
import { toTable } from '../lage.ts';
import { placements, werk, type Placed, type Werk } from './index.ts';


type Glow = { readonly part: Part; readonly mesh: THREE.Mesh; readonly material: THREE.MeshStandardMaterial };
/** Feuer hat je Teil ein eigenes Material, dessen Farbe es stufenlos dimmt. Im gemeinsamen Netz der bewegten Teile geht das nicht. */
function fire(site: Site, part: Part): Glow {
  const g = new Geo(), material = paint({ snow: false });
  g.q = site.q;
  part.draw(g);
  return { part, material, mesh: g.mesh(material, false) };
}

function put(site: Site, p: Placed, first: Werk): { group: THREE.Group | null; update(w: Werk): void } {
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
    update: (w) => {
      now = w;
      placed.pose(w);
      if (!glows.length) return;
      const poses = p.pose(w), bright = p.bright!(w), power = p.lampLevel!(w);
      for (const f of glows) {
        setPose(f.mesh, f.part, poses[f.part.name]);
        f.material.color.setScalar(bright[f.part.name]!);
      }
      for (const [i, lamp, full] of lamps) lamp.power = full * power[i]!;
    },
  };
}
/** Der Große Ofen mit Werkshof, Thermometerturm und Werkssiedlung am Tisch */
export const scene: Scene = {
  build: (site) => {
    const group = new THREE.Group(), first = werk(site.world), all = placements.map((p) => put(site, p, first));
    for (const p of all) if (p.group) group.add(p.group);
    return {
      group,
      update: (w) => {
        const now = werk(w);
        for (const p of all) p.update(now);
      },
    };
  },
};
