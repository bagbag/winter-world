import * as THREE from 'three';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { Geo } from '../../../view/geo.ts';
import type { Lamp } from '../../../view/lightmap.ts';
import { paint } from '../../../view/material.ts';
import type { Scene, Site } from '../../contract.ts';
import { setPose, type Part } from '../../model.ts';
import { place } from '../../place.ts';
import { toTable } from '../lage.ts';
import { betrieb, celsius, placements, type Placed, type Werk } from './index.ts';

/** Alles aus dem Zustand der Welt. Sand und Asche stehen fest, bis die Waren K3 und K4 fahren. */
const werk = (w: World): Werk => ({
  ...betrieb(w.hour, w.time, w.weather.wind),
  celsius: celsius(w), gestern: -5 + 4 * Math.sin(w.day * 2.4), sand: 0.7, asche: 0.55, haengt: w.weather.snowfall < 0.05,
});

type Glow = { readonly part: Part; readonly mesh: THREE.Mesh; readonly material: THREE.MeshStandardMaterial };
/** Feuer hat je Teil ein eigenes Material, dessen Farbe es stufenlos dimmt. Im gemeinsamen Netz der bewegten Teile geht das nicht. */
function fire(site: Site, part: Part): Glow {
  const g = new Geo(), material = paint({ snow: false });
  g.q = site.q;
  part.draw(g);
  return { part, material, mesh: g.mesh(material, false) };
}

function put(site: Site, p: Placed, first: Werk): { group: THREE.Group | null; update(w: Werk): void } {
  const { model } = p, hot = p.bright?.(first) ?? {}, level = p.lampLevel?.(first) ?? [];
  const placed = place<Werk>(site, { ...model, pose: p.pose, parts: model.parts.filter((q) => !(q.name in hot)), lamps: model.lamps.filter((_, i) => (level[i] ?? null) === null) }, p.at, p.ry);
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
      placed.pose(w);
      if (!glows.length) return;
      const poses = p.pose(w), bright = p.bright!(w), now = p.lampLevel!(w);
      for (const f of glows) {
        setPose(f.mesh, f.part, poses[f.part.name]);
        f.material.color.setScalar(bright[f.part.name]!);
      }
      for (const [i, lamp, power] of lamps) lamp.power = power * now[i]!;
    },
  };
}
/** Person, die ein Gerät bedient. `x`, `z` und `turn` gelten im Bauwerk. */
function worker(id: string, x: number, y: number, z: number, turn: number, name?: string): Folk {
  const p = placements.find((q) => q.id === id)!, [a, b] = toTable({ x: p.at[0], z: p.at[2], ry: p.ry }, x, z);
  return { x: a, y: p.at[1] + y, z: b, heading: p.ry + turn, phase: x, size: 1, coat: 0.35, hat: 0.15, pose: 'arbeit', hold: '', carry: false, alpha: 0, ...(name && { name }) };
}

/** Der Große Ofen mit Werkshof, Thermometerturm und Werkssiedlung am Tisch */
export const scene: Scene = {
  build: (site) => {
    const group = new THREE.Group(), first = werk(site.world), all = placements.map((p) => put(site, p, first));
    for (const p of all) if (p.group) group.add(p.group);
    // Hammer und Blasebalg gehen nicht von allein. Bis die Simulation Leute schickt, stehen sie nur im Bild.
    const smith = worker('schmiede', 0.5, 0.32, 1.7, Math.PI), stoker = worker('blasebalg', -8.6, 0.1, 1, Math.PI, 'Rußmann');
    return {
      group, figures: [smith, stoker],
      update: (w) => {
        const now = werk(w);
        for (const p of all) p.update(now);
        smith.alpha = now.esse > 0.6 ? 1 : 0;
        stoker.alpha = now.hub !== 0.15 ? 1 : 0;
      },
    };
  },
};
