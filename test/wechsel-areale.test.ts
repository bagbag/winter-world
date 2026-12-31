// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { World } from '../src/sim/world.ts';
import type { Lamp } from '../src/view/lightmap.ts';
import { eye, rund } from './wechsel-ansicht.ts';
import { eigene, fremde } from './wechsel-welt.ts';

const { Scenery } = await import('../src/view/scenery.ts');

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
