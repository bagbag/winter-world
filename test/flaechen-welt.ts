/** Sammelt, was auf dem Tisch steht, aus denselben Bauanleitungen wie `Stage` */
import * as THREE from 'three';
import type { RegionScene, Scene } from '../src/regions/contract.ts';
import type { Win } from '../src/view/windows.ts';
import { eye } from './wechsel-ansicht.ts';
import { netze, teileVon, type Boden, type Teil } from './flaechen.ts';

const { World } = await import('../src/sim/world.ts');
const { heightAt, houses } = await import('../src/world/layout.ts');
const { cityTerrain } = await import('../src/view/camera/solids.ts');
const { scenes } = await import('../src/regions/all-views.ts');
const { naehte } = await import('../src/regions/naehte/alle.ts');
const { Geo } = await import('../src/view/geo.ts');
const { Movers } = await import('../src/view/movers.ts');
const { Lettering } = await import('../src/view/lettering.ts');
const { Scenery } = await import('../src/view/scenery.ts');
const { Houses } = await import('../src/view/houses/index.ts');
const { townSite } = await import('../src/view/houses/site.ts');
const { TOWN } = await import('../src/view/houses/town.ts');
const { plantTrees } = await import('../src/view/nature.ts');
const { buildBuildings } = await import('../src/view/buildings.ts');
const { TrackView } = await import('../src/view/rolling/trackwork.ts');
const { zäune } = await import('../src/view/mittendrin/zaun.ts');
const { landBodies } = await import('../src/view/table/landscape.ts');
/** Gelände, in der Geschenkefabrik deren unterster Fußboden: Sie liegt im Berg, und die Kamera steht darin. */
export const boden: Boden = (x, z, y) => cityTerrain.hollows.find((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && y >= h.y0 && y < h.y1)?.y0 ?? heightAt(x, z);
type Draw = (g: InstanceType<typeof Geo>) => void;

const world = new World();
/** Fenster sind Rechtecke mit eigenem Shader. */
const glas = new THREE.PlaneGeometry(1, 1);
const fenster = (l: readonly Win[], wo: string): Teil[] => l.map((w) => ({ shape: glas, at: w.m.clone().scale(new THREE.Vector3(w.w, w.h, 1)), r: 0.1, g: 0.05, b: 0.4, snow: 0, glow: 1, q: w.q, stuff: 0, wo: `${wo} fenster`, art: 'farbe', von: 'fenster' }));
const formen = new Map<Draw, Map<number, InstanceType<typeof Geo>['parts']>>();
const drawn = (draw: Draw, q: number): InstanceType<typeof Geo>['parts'] => {
  const by = formen.get(draw) ?? new Map<number, InstanceType<typeof Geo>['parts']>(), old = by.get(q);
  if (old) return old;
  const g = new Geo();
  g.q = q;
  draw(g);
  formen.set(draw, by.set(q, g.parts));
  return g.parts;
};

/** Alles, was gebaut wird: Regionen für sich, ihre Areale, die Nähte */
const alle: ReadonlyMap<string, { readonly scenes: Record<string, RegionScene>; readonly naht?: (typeof naehte)[number] }> = new Map([
  ...Object.entries(scenes).flatMap(([folder, region]) => [
    [folder, { scenes: { [folder]: { build: (s: Parameters<Scene['build']>[0]) => region.build(s), districts: {} } } }] as const,
    ...(Object.entries(region.districts) as [string, Scene][]).map(([id, scene]) => [id, { scenes: { [folder]: { build: () => null, districts: { [id]: scene } } } }] as const),
  ]),
  ...naehte.map((n) => [n.id, { scenes: {}, naht: n }] as const),
]);
export const orte = [...alle.keys()];

/** Die Fabrik bewegt ihre Maschinen und Wichtel nur, wenn jemand hineinsieht. */
const fabrik = eye.clone();
fabrik.position.set(-89, 5, 110);
fabrik.lookAt(-89, 5, 70);
fabrik.updateMatrixWorld();
/** Baut einen Ort für sich allein. `Scenery` liest ihre Liste erst beim Aufbau, darum genügt es, sie so lange auszutauschen. */
export function ort(id: string): Teil[] {
  const { scenes: mine, naht } = alle.get(id)!, list = scenes as Record<string, RegionScene>, seams = naehte as (typeof naehte)[number][], before = { ...list }, seamsBefore = [...seams];
  // Bewegte Teile und Schrift verschwinden beim Aufbau in gemeinsamen Netzen; hier zählt, wo jedes einzelne steht.
  const out: Teil[] = [], wins: Win[] = [], moving: { o: THREE.Object3D; draw: Draw; q: number }[] = [], letters: { an: THREE.Object3D | undefined; draw: Draw; q: number }[] = [];
  const { add } = Movers.prototype, write = Lettering.prototype.add;
  Movers.prototype.add = function (draw, q, sight) {
    const o = add.call(this, draw, q, sight);
    moving.push({ o, draw: typeof draw === 'function' ? draw : draw[0]!.draw, q });
    return o;
  };
  Lettering.prototype.add = function (owner, group, q, x, z, draw, o = {}) {
    letters.push({ an: o.an, draw, q });
    return write.call(this, owner, group, q, x, z, draw, o);
  };
  for (const k of Object.keys(list)) delete list[k];
  Object.assign(list, mine);
  seams.length = 0;
  if (naht) seams.push(naht);
  try {
    const s = new Scenery(world, { add: (x, z, r, color, q, power = 1) => ({ x, z, r, color: new THREE.Color(color), q, power }) }, wins, [], () => undefined);
    s.update(world, 1 / 60, id === 'stadt/werkstatt' ? fabrik : eye, true);
    for (const g of s.fixed) out.push(...teileVon(g.parts, id));
    for (const p of s.places) out.push(...teileVon(p.build().parts, `${id} nah`));
    // Die Wichtel stehen beim Start alle auf einem Fleck; jeden für sich prüft flaechen-figuren.ts.
    out.push(...netze(s.group, `${id} netz`).filter((t) => !t.von?.startsWith('view/workshop-crew')), ...fenster(wins, id));
  } finally {
    Movers.prototype.add = add;
    Lettering.prototype.add = write;
    for (const k of Object.keys(list)) delete list[k];
    Object.assign(list, before);
    seams.splice(0, Infinity, ...seamsBefore);
  }
  for (const { o, draw, q } of moving) {
    let show = true, top = o;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) show &&= p.visible, top = p;
    top.updateMatrixWorld(true);
    if (show && Math.abs(o.matrixWorld.determinant()) > 1e-9) out.push(...teileVon(drawn(draw, q), `${id} bewegt`, 'welt', o.matrixWorld));
  }
  for (const { an, draw, q } of letters) out.push(...teileVon(drawn(draw, q), `${id} schrift`, 'welt', an?.matrixWorld));
  return out;
}
/** Häuser aus dem Baukasten */
export function häuser(): Teil[] {
  const homes = new Houses(houses.filter((h) => !h.shell), townSite(plantTrees()), TOWN);
  return [...homes.fixed.flatMap((g) => teileVon(g.parts, 'haus')), ...homes.places.flatMap((p) => teileVon(p.build().parts, 'haus nah')), ...netze(homes.group, 'haus netz'), ...fenster(homes.wins, 'haus')];
}
/** Gleise, Trafos, Tunnel, Zäune und Landschaft */
export function land(): Teil[] {
  const core = new Geo(), tracks = new TrackView(), trafo = netze(buildBuildings(core), 'trafo');
  tracks.update(world, 1 / 60, eye);
  return [...trafo, ...teileVon(core.parts, 'trafo'), ...teileVon(tracks.fixed.parts, 'gleis'), ...netze(tracks.group, 'gleis netz'), ...teileVon(zäune().parts, 'zaun'), ...teileVon(landBodies().parts, 'land')];
}
