// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';
import { Rolling, atWindow } from '../src/view/rolling/fleet.ts';

const eye = new THREE.PerspectiveCamera();
const blick = (r: Rolling, w: World, x: number, z: number): void => {
  eye.position.set(x, 3, z);
  eye.updateMatrixWorld();
  r.update(w, 1 / 30, eye);
};

test('Herr Eilig sitzt vom Einsteigen bis zur Rückkehr an seinem Fenster, jeder andere an einem eigenen', () => {
  const w = new World(network.lines[0]!.trains), r = new Rolling(w), f = { x: 0, y: 0, z: 0, heading: 0 }, { eilig } = w.people;
  w.hour = 9;
  w.people.grace = true;
  assert.equal(atWindow(w, f), false);
  for (let i = 0; i < 6000 && !eilig.aboard; i++) w.step(1 / 30);
  const zug = w.rail.trains.find((t) => t.name === eilig.aboard)!, er = () => r.riders.filter((p) => p.name === 'Herr Eilig');
  assert.ok(zug, 'er fährt mit');
  let weit = 0, bilder = 0, mit = 0;
  const start = zug.s;
  for (; eilig.aboard && bilder < 400; bilder++) {
    assert.ok(atWindow(w, f));
    blick(r, w, f.x, f.z);
    const [p, ...rest] = er();
    assert.ok(p && !rest.length && p.alpha === 1);
    assert.ok(Math.hypot(p.x - f.x, p.z - f.z) < 0.05 && Math.abs(p.y + 0.9 - f.y) < 0.5, 'Film und Figur meinen dasselbe Fenster');
    // Kommt der Film mitten in der Fahrt dazu, sitzt er am selben Platz.
    if (bilder % 50 === 0) {
      const neu = new Rolling(w);
      blick(neu, w, f.x, f.z);
      assert.deepEqual(neu.riders.filter((q) => q.name === p.name).map((q) => [q.x, q.z]), [[p.x, p.z]]);
    }
    const plätze = r.riders.map((q) => `${q.x.toFixed(2)} ${q.z.toFixed(2)}`);
    assert.equal(new Set(plätze).size, plätze.length, 'zwei auf einem Platz');
    mit = Math.max(mit, plätze.length);
    weit = Math.max(weit, Math.abs(zug.s - start));
    for (let i = 0; i < 12; i++) w.step(1 / 30);
  }
  assert.ok(weit > 40, 'der Zug fuhr');
  assert.ok(!eilig.aboard && eilig.visible, 'er ist wieder da');
  blick(r, w, 0, 48);
  assert.deepEqual(er(), []);
  assert.ok(mit > 1, `nur ${mit} Mitfahrende`);
});
