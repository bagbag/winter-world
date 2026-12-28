/** Sammelt alles, was auf dem Tisch steht, so wie `Stage` es aufbaut */
import * as THREE from 'three';
import { eye } from './wechsel-ansicht.ts';
import { netze, teileVon, type Teil } from './flaechen.ts';

const { World } = await import('../src/sim/world.ts');
const { houses } = await import('../src/world/layout.ts');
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
type Win = import('../src/view/windows.ts').Win;
type Draw = (g: InstanceType<typeof Geo>) => void;

/** Fenster sind Rechtecke mit eigenem Shader; dahinter liegt immer eine Wand anderer Farbe. */
const glas = new THREE.PlaneGeometry(1, 1);
const fenster = (l: readonly Win[]): Teil[] => l.map((w) => ({ shape: glas, at: w.m.clone().scale(new THREE.Vector3(w.w, w.h, 1)), r: 0.1, g: 0.05, b: 0.4, snow: 0, glow: 1, q: w.q, stuff: 0, wo: 'fenster', art: 'farbe' }));

export function welt(): Teil[] {
  const out: Teil[] = [], w = new World(), wins: Win[] = [];
  // Bewegte Teile und Schrift verschwinden beim Aufbau in gemeinsamen Netzen; hier zählt, wo jedes einzelne steht.
  const moving: { o: THREE.Object3D; draw: Draw; q: number }[] = [], letters: { an: THREE.Object3D | undefined; draw: Draw; q: number }[] = [];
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
  const s = new Scenery(w, { add: (x, z, r, color, q, power = 1) => ({ x, z, r, color: new THREE.Color(color), q, power }) }, wins, [], () => undefined);
  Movers.prototype.add = add;
  Lettering.prototype.add = write;
  s.update(w, 1 / 60, eye, true);
  for (const g of s.fixed) out.push(...teileVon(g.parts, 'areal'));
  for (const p of s.places) out.push(...teileVon(p.build().parts, 'areal nah'));
  const drawn = (draw: Draw, q: number): InstanceType<typeof Geo>['parts'] => {
    const g = new Geo();
    g.q = q;
    draw(g);
    return g.parts;
  };
  for (const { o, draw, q } of moving) {
    let show = true, top = o;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) show &&= p.visible, top = p;
    top.updateMatrixWorld(true);
    if (show && Math.abs(o.matrixWorld.determinant()) > 1e-9) out.push(...teileVon(drawn(draw, q), 'bewegt', 'welt', o.matrixWorld));
  }
  for (const { an, draw, q } of letters) out.push(...teileVon(drawn(draw, q), 'schrift', 'welt', an?.matrixWorld));
  out.push(...netze(s.group, 'areal netz'));

  const homes = new Houses(houses.filter((h) => !h.shell), townSite(plantTrees()), TOWN), core = new Geo(), tracks = new TrackView();
  wins.push(...homes.wins);
  for (const g of homes.fixed) out.push(...teileVon(g.parts, 'haus'));
  for (const p of homes.places) out.push(...teileVon(p.build().parts, 'haus nah'));
  out.push(...netze(homes.group, 'haus netz'), ...netze(buildBuildings(core), 'trafo'), ...teileVon(core.parts, 'trafo'));
  tracks.update(w, 1 / 60, eye);
  out.push(...teileVon(tracks.fixed.parts, 'gleis'), ...netze(tracks.group, 'gleis netz'), ...teileVon(zäune().parts, 'zaun'), ...teileVon(landBodies().parts, 'land'), ...fenster(wins));
  return out;
}
