// Rechenzeit: 20 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { network } from '../src/regions/network.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import { TALL } from '../src/view/forest.ts';
import { plantTrees } from '../src/view/nature.ts';
import { Picker } from '../src/view/picking.ts';

Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720 });
const w = new World(network.lines[0]!.trains), shown = new Shown(w), set = citySetting(shown), spot = { x: 384, y: -4, z: 33 };
const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: set.view }), rig = new CameraRig(new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), set), bäume = plantTrees();
const picker = new Picker(shown, rig, port, bäume);

test('Ein Tipp auf Fuß, Mitte oder Krone eines freien Baums trifft ihn, aus jeder Nähe', () => {
  let getippt = 0;
  const daneben: string[] = [];
  for (const dist of [12, 20, 32]) for (let i = 0; i < bäume.length; i += 3) {
    const t = bäume[i]!, y = set.sight.terrain.height(t.x, t.z);
    rig.cam.position.set(t.x + Math.sin(0.3) * dist * 0.94, y + 2 + dist * 0.34, t.z + Math.cos(0.3) * dist * 0.94);
    rig.cam.lookAt(t.x, y + 2, t.z);
    rig.cam.updateMatrixWorld(true);
    const c = rig.cam.position, punkte = [0.12, 0.5, 0.85].map((h) => new THREE.Vector3(t.x, y + h * TALL * t.s, t.z));
    // Nur wen man wirklich ganz sieht: kein Haus und kein anderer Baum davor
    const frei = punkte.every((p) => set.sight.clear(c.x, c.y, c.z, p.x, p.y, p.z, undefined, 1 - (1.8 * t.s) / c.distanceTo(p)));
    const vorn = bäume.some((q) => q !== t && Math.hypot(q.x - c.x, q.z - c.z) < Math.hypot(t.x - c.x, t.z - c.z) && Math.abs((q.x - c.x) * (t.z - c.z) - (q.z - c.z) * (t.x - c.x)) / Math.hypot(t.x - c.x, t.z - c.z) < 3.2);
    if (!frei || vorn) continue;
    for (const p of punkte) {
      const v = p.clone().project(rig.cam), x = ((v.x + 1) / 2) * innerWidth, z = ((1 - v.y) / 2) * innerHeight;
      if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) continue;
      const hit = picker.pick(x, z, true);
      // Leute, Züge und Griffe davor gehen vor.
      if (hit.target !== 'baum' && hit.target !== 'boden') continue;
      getippt++;
      if (hit.target !== 'baum' || Math.hypot(hit.at!.x - t.x, hit.at!.z - t.z) > 0.01) daneben.push(`${i} aus ${dist}: ${hit.target}`);
    }
  }
  assert.ok(getippt > 40, `nur ${getippt}`);
  assert.deepEqual(daneben, []);
});
