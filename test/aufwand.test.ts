// Rechenzeit: 20 s
/** Wächter: Wie viele Dreiecke alles Feste an einigen Blicken kostet, im Bild und im Schatten. Was neu gebaut wird, fällt hier auf, wenn es außerhalb des Bildes oder feiner als sichtbar gezeichnet wird. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import './wechsel-ansicht.ts';

const { World } = await import('../src/sim/world.ts');
const { houses } = await import('../src/world/layout.ts');
const { QUALITY } = await import('../src/view/engine.ts');
const { bild } = await import('../src/view/fein.ts');
const { Geo } = await import('../src/view/geo.ts');
const { buildBuildings } = await import('../src/view/buildings.ts');
const { Houses } = await import('../src/view/houses/index.ts');
const { townSite } = await import('../src/view/houses/site.ts');
const { TOWN } = await import('../src/view/houses/town.ts');
const { plantTrees } = await import('../src/view/nature.ts');
const { Room } = await import('../src/view/room.ts');
const { Scenery } = await import('../src/view/scenery.ts');
const { SunShadow } = await import('../src/view/shadows.ts');
const { Streckennetz } = await import('../src/view/strecken.ts');
const { Tiles } = await import('../src/view/tiles.ts');
const { landBodies } = await import('../src/view/table/landscape.ts');
const { View } = await import('../src/view/view.ts');

const g = new Geo();
buildBuildings(g);
const homes = new Houses(houses.filter((h) => !h.shell), townSite(plantTrees()), TOWN);
const world = new World(), areale = new Scenery(world, { add: (x, z, r, color, q, power = 1) => ({ x, z, r, color: new THREE.Color(color), q, power }) }, [], [], () => undefined);
const tiles = new Tiles([g, ...homes.fixed, ...areale.fixed, landBodies()], new THREE.MeshBasicMaterial());
for (const p of [...homes.places, ...areale.places]) tiles.later(p.x, p.z, p.build);
while (tiles.work({ look: new THREE.Vector3() } as InstanceType<typeof View>, 1000));
for (const t of tiles.list) t.here = 1;
const zimmer = new Room('niedrig').group;

/** Ort, Neigung und Abstand; Obergrenzen, gut ein Zwölftel über dem heutigen Stand, in Tausend Dreiecken für Bild und Schatten, zuletzt die einzelnen Zeichnungen zusammen */
const BLICKE = [
  ['Stadt', [0, 6, 0.55, 190], 806, 352, 229],
  ['Markt', [-12, 4, 0.62, 45], 313, 180, 63],
  ['Tisch', [0, 0, 0.75, 800], 418, 294, 206],
  ['Gasse', [-12, 4, 0.3, 14], 322, 161, 39],
] as const;
for (const [name, [x, z, pitch, dist], most, mostS, draws] of BLICKE) test(`${name}: Festes am Telefon auf „niedrig“`, (t) => {
  const cam = new THREE.PerspectiveCamera(32, 440 / 752, 0.5, 2500), look = new THREE.Vector3(x, 0, z), light = new THREE.DirectionalLight(), vorher = { ...bild };
  cam.position.set(x, Math.sin(pitch) * dist, z + Math.cos(pitch) * dist);
  cam.lookAt(look);
  light.shadow.mapSize.setScalar(QUALITY.niedrig.shadow);
  const view = new View().set(cam, look, 752, true), sonne = new SunShadow(light, { update: () => undefined } as never);
  sonne.update({} as THREE.WebGLRenderer, view, new THREE.Vector3(-0.6, 0.5, 0.6));
  Object.assign(bild, { view, sonne, fein: QUALITY.niedrig.fein });
  areale.update(world, 1 / 60, cam, true);
  tiles.select(1);
  // Wie three: erst fragen, ob das Netz in diesem Durchgang zu sehen ist, dann seine Strecken nehmen.
  const zahl = (schatten: boolean): [number, number] => {
    const out: [number, number] = [0, 0], f = schatten ? light.shadow.getFrustum() : view.frustum;
    for (const wurzel of [tiles.group, areale.group, zimmer]) wurzel.updateMatrixWorld(true), wurzel.traverseVisible((o) => {
      if (!(o instanceof Streckennetz) || (schatten && !o.castShadow) || !o.intersectsFrustum(f)) return;
      (o[schatten ? 'onBeforeShadow' : 'onBeforeRender'] as () => void)();
      out[0] += o._multiDrawCounts.subarray(0, o._multiDrawCount).reduce((n, c) => n + c, 0) / 3000;
      out[1] += o._multiDrawCount;
    });
    return out;
  };
  const [a, n] = zahl(false), [b, m] = zahl(true), text = `${name}: Bild ${a.toFixed(0)} von ${most}, Schatten ${b.toFixed(0)} von ${mostS} Tausend, Zeichnungen ${n + m} von ${draws}`;
  Object.assign(bild, vorher);
  t.diagnostic(text);
  assert.ok(a > 0 && b > 0 && a <= most && b <= mostS && n + m <= draws, text);
});
