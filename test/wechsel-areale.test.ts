// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { World } from '../src/sim/world.ts';
import type { Lamp } from '../src/view/lightmap.ts';
import { eye, rund } from './wechsel-ansicht.ts';
import { eigene, fremde } from './wechsel-welt.ts';

const { Scenery } = await import('../src/view/scenery.ts'), { bild } = await import('../src/view/fein.ts'), { View } = await import('../src/view/view.ts');

function areale(w: World) {
  const lamps: Lamp[] = [], s = new Scenery(w, { add: (x, z, r, color, q, power = 1, on) => {
    const l: Lamp = { x, z, r, color: new THREE.Color(color), q, power, ...(on && { on }) };
    lamps.push(l);
    return l;
  } }, [], [], () => undefined);
  const roots = (s as unknown as { movers: { groups: { root: THREE.Object3D }[][] } }).movers.groups.flat().map((g) => g.root);
  return {
    s, licht: () => lamps.map((l) => rund([l.x, l.z, l.power, l.on?.() ?? 1])),
    // Wo Unsichtbare stehen, ist gleich.
    figuren: () => s.figures.map((f) => ('name' in f ? f.name : '') + (f.alpha ? rund([f.x, f.y, f.z, f.heading, f.alpha]).join() : ' unsichtbar')),
    teile: () => {
      s.group.updateMatrixWorld(true);
      return roots.map((o) => `${o.visible} ${rund(o.matrixWorld.elements).join()}`);
    },
  };
}
const ungleich = (a: readonly unknown[], b: readonly unknown[]): string[] => a.flatMap((x, i) => (JSON.stringify(x) === JSON.stringify(b[i]) ? [] : [`${i}: ${JSON.stringify(x)} statt ${JSON.stringify(b[i])}`]));

test('Areale zeigen nach einem Wechsel die neue Welt, als wären sie für sie gebaut', () => {
  const own = eigene().finish(), film = fremde().finish(), a = areale(own), b = areale(film);
  const vorher = [a.licht(), a.figuren()];
  for (const x of [a, b]) x.s.update(film, 1 / 60, eye, true);
  assert.deepEqual(ungleich(a.licht(), b.licht()), []);
  assert.deepEqual(ungleich(a.figuren(), b.figuren()), []);
  assert.deepEqual(ungleich(a.teile(), b.teile()), []);
  a.s.update(own, 1 / 60, eye, true);
  const mittag = [a.licht(), a.figuren()];
  assert.notDeepEqual(mittag, vorher);
  // Auch nach längerem Betrieb in der einen Welt bleibt nichts von ihr hängen.
  for (let i = 0; i < 40; i++) a.s.update(own, 1 / 60, eye);
  a.s.update(film, 1 / 60, eye, true);
  assert.deepEqual(ungleich(a.licht(), b.licht()), []);
  assert.deepEqual(ungleich(a.figuren(), b.figuren()), []);
});

test('Was niemand sieht, ruht, und was ins Bild kommt, ist in diesem Bild an der Reihe', () => {
  const w = eigene().finish(), { s } = areale(w), cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900), vorher = { ...bild };
  type Areal = { view: { update?: (w: World, dt: number, e: unknown) => void }; raum: THREE.Box3; überall: boolean };
  const alle = (s as unknown as { mounted: Areal[] }).mounted.filter((m) => m.view.update && !m.überall), rufe = alle.map((): number[] => []);
  alle.forEach((m, i) => {
    const { update } = m.view;
    m.view.update = (a, dt, e) => (rufe[i]!.push(dt), update!(a, dt, e));
  });
  const blick = (y: number): InstanceType<typeof View> => {
    cam.position.set(0, 30, 80);
    cam.lookAt(0, y, 0);
    cam.updateMatrixWorld();
    return new View().set(cam, new THREE.Vector3(0, y, 0), 800, true);
  };
  try {
    Object.assign(bild, { view: blick(400), sonne: { trifft: () => false, trifftKasten: () => false } });
    s.update(w, 1 / 60, cam, true);
    rufe.forEach((r) => (r.length = 0));
    let meist = 0;
    for (let n = 0; n < 600; n++) {
      const da = rufe.reduce((a, r) => a + r.length, 0);
      s.update(w, 1 / 60, cam);
      meist = Math.max(meist, rufe.reduce((a, r) => a + r.length, 0) - da);
    }
    // Wer Rauch macht, läuft weiter, deshalb nicht alle.
    const selten = rufe.filter((r) => r.length <= 26);
    assert.ok(selten.length > alle.length * 0.7, `${selten.length} von ${alle.length} ruhen`);
    assert.ok(selten.every((r) => r.length >= 24 && Math.abs(r.reduce((a, b) => a + b, 0) - 10) < 0.6), 'keine Zeit geht verloren');
    assert.ok(meist < alle.length * 0.35, `${meist} in einem Bild`);
    rufe.forEach((r) => (r.length = 0));
    Object.assign(bild, { view: blick(0) });
    s.update(w, 1 / 60, cam);
    const da = alle.flatMap((m, i) => (bild.view!.seiten.kasten(m.raum) ? [rufe[i]!.length] : []));
    assert.ok(da.length > 3 && da.every((n) => n === 1), da.join());
  } finally {
    Object.assign(bild, vorher);
  }
});
