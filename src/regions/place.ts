import * as THREE from 'three';
import { Geo } from '../view/geo.ts';
import { matStatic } from '../view/material.ts';
import type { Level, Site } from './contract.ts';
import { setPose, type Model, type V3 } from './model.ts';

/** Lage eines Fensters oder Schilds, Vorderseite nach +z, um ry gedreht */
export const facing = (x: number, y: number, z: number, ry: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
/** Brennt von der Dämmerung bis zum Morgen. */
export const dusk: Level = (w) => (w.daylight < 0.45 ? 1 : 0);

export type Placed<S> = {
  /** Bewegte Teile. Gehört in `View.group` oder `View.detail`. */
  readonly group: THREE.Group;
  readonly parts: ReadonlyMap<string, THREE.Object3D>;
  pose(state: S): void;
};

/** Setzt ein Bauwerk auf den Tisch. `at` ist sein Fuß in Tischkoordinaten, `lit` regelt seine Fenster. */
export function place<S>(site: Site, model: Model<S>, at: V3, ry = 0, lit: string | Level = dusk): Placed<S> {
  const [x, y, z] = at, frame = facing(x, y, z, ry), p = new THREE.Vector3();
  const world = (v: readonly number[]) => p.set(v[0]!, v[1]!, v[2]!).applyMatrix4(frame);
  site.g.at(x, y, z, ry, () => model.base(site.g));
  site.near(x, z, (g) => g.at(x, y, z, ry, () => model.detail(g)));
  for (const l of model.lamps) {
    world([l.x, l.y, l.z]);
    site.lamp({ x: p.x, z: p.z, r: l.r, color: l.color, power: l.power });
  }
  for (const w of model.windows) site.window({ ...w, m: frame.clone().multiply(w.m) }, lit);
  for (const s of model.signs) site.sign({ ...s, at: world(s.at).toArray(), ry: s.ry + ry });
  for (const s of model.smokes) site.chimney(...world(s).toArray());

  const group = new THREE.Group(), parts = new Map<string, THREE.Object3D>();
  group.applyMatrix4(frame);
  for (const part of model.parts) {
    const g = new Geo(), o = new THREE.Group();
    g.q = site.q;
    part.draw(g);
    if (!g.empty) o.add(g.mesh(matStatic));
    setPose(o, part);
    parts.set(part.name, o);
  }
  for (const part of model.parts) {
    const parent = part.parent === undefined ? group : parts.get(part.parent);
    if (!parent) throw new Error(`${model.name}: Teil „${part.name}“ hängt an „${part.parent}“, das es nicht gibt`);
    parent.add(parts.get(part.name)!);
  }
  return {
    group, parts,
    pose: (state) => {
      const poses = model.pose(state);
      for (const part of model.parts) setPose(parts.get(part.name)!, part, poses[part.name]);
    },
  };
}
