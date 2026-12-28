import * as THREE from 'three';
import type { Block, Eye, Level, Sight, Site } from './contract.ts';
import { setPose, type Area, type Model, type V3 } from './model.ts';

/** Lage eines Fensters oder Schilds, Vorderseite nach +z, um ry gedreht */
export const facing = (x: number, y: number, z: number, ry: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
/** Brennt von der Dämmerung bis zum Morgen. */
export const dusk: Level = (w) => (w.daylight < 0.45 ? 1 : 0);

/** Grundflächen eines Bauwerks am Ort `at` */
export const blocksOf = (model: Pick<Model, 'area'>, [x, , z]: V3, ry = 0): Block[] =>
  (Array.isArray(model.area) ? (model.area as readonly Area[]) : [model.area as Area]).map((a) => {
    const u = (a.x0 + a.x1) / 2, v = (a.z0 + a.z1) / 2;
    return { x: x + u * Math.cos(ry) + v * Math.sin(ry), z: z - u * Math.sin(ry) + v * Math.cos(ry), ry, w: a.x1 - a.x0, d: a.z1 - a.z0, top: a.top, solid: a.solid ?? true };
  });

export type Placed<S> = {
  readonly blocks: readonly Block[];
  /** Bewegte Teile. Muss nur dann in `View.group`, wenn eigene Netze daran hängen. */
  readonly group: THREE.Group;
  readonly parts: ReadonlyMap<string, THREE.Object3D>;
  pose(state: S): void;
};

/** Regel für offene Häuser: nur sichtbar, wenn die Kamera vor der Schauseite eines Bauwerks an `at` steht. */
export const before = ([x, , z]: V3, ry: number) => (e: Eye): boolean => (e.x - x) * Math.sin(ry) + (e.z - z) * Math.cos(ry) > 0;

/** Setzt ein Bauwerk auf den Tisch. `at` ist sein Fuß in Tischkoordinaten, `lit` regelt seine Fenster, `sight` gilt für Nahdetails und bewegte Teile. */
export function place<S>(site: Site, model: Model<S>, at: V3, ry = 0, lit: string | Level = dusk, sight?: Sight): Placed<S> {
  const [x, y, z] = at, frame = facing(x, y, z, ry), p = new THREE.Vector3();
  const world = (v: readonly number[]) => p.set(v[0]!, v[1]!, v[2]!).applyMatrix4(frame);
  site.g.at(x, y, z, ry, () => model.base(site.g));
  site.near(x, z, (g) => g.at(x, y, z, ry, () => model.detail(g)), sight);
  const { schrift } = model;
  if (schrift) site.schrift(x, z, (g) => g.at(x, y, z, ry, () => schrift(g)), sight);
  for (const l of model.lamps) {
    world([l.x, l.y, l.z]);
    site.lamp({ x: p.x, z: p.z, r: l.r, color: l.color, power: l.power, ...(l.q !== undefined && { q: l.q }), ...(l.on && { on: l.on }) });
  }
  for (const w of model.windows) site.window({ ...w, m: frame.clone().multiply(w.m) }, lit);
  for (const s of model.signs) site.sign({ ...s, at: world(s.at).toArray(), ry: s.ry + ry });
  for (const s of model.smokes) site.chimney(...world(s).toArray());

  const group = new THREE.Group(), parts = new Map<string, THREE.Object3D>();
  group.applyMatrix4(frame);
  for (const part of model.parts) {
    const o = site.part(part.draw, sight);
    setPose(o, part);
    parts.set(part.name, o);
  }
  for (const part of model.parts) {
    const parent = part.parent === undefined ? group : parts.get(part.parent);
    if (!parent) throw new Error(`${model.name}: Teil „${part.name}“ hängt an „${part.parent}“, das es nicht gibt`);
    parent.add(parts.get(part.name)!);
  }
  // Erst wenn alle Teile hängen: Die Schrift sucht von ihrem Teil aus nach oben.
  for (const part of model.parts) if (part.schrift) site.schrift(x, z, part.schrift, { ...sight, an: parts.get(part.name)! });
  return {
    group, parts, blocks: blocksOf(model, at, ry),
    pose: (state) => {
      const poses = model.pose(state);
      for (const part of model.parts) setPose(parts.get(part.name)!, part, poses[part.name]);
    },
  };
}
