import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Geo } from '../src/view/geo.ts';
import { Tiles } from '../src/view/tiles.ts';
import { View } from '../src/view/view.ts';
const box = (x: number, n = 5) => { const g = new Geo(); for (let i = 0; i < n; i++) g.box(1, 1, 1, x + i * 0.1, 0, 10, 0xffffff); return g; };
test('Orte einer Kachel teilen ein Netz, Orte mit eigener Regel nicht', () => {
  const t = new Tiles([box(10)], new THREE.MeshBasicMaterial()), cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900);
  cam.position.set(20, 10, 40); cam.lookAt(20, 0, 10); cam.updateMatrixWorld();
  const v = new View().set(cam, new THREE.Vector3(20, 0, 10), 800, true);
  let open = false;
  for (const x of [5, 20, 60]) t.later(x, 10, () => box(x));
  t.later(200, 10, () => box(200));
  t.later(20, 12, () => box(20), () => open);
  t.later(21, 12, () => new Geo());
  assert.equal(t.pending, 6);
  for (let i = 0; i < 50 && t.pending; i++) t.work(v, 5);
  assert.equal(t.pending, 0);
  assert.equal(t.list.length, 4); // Start, gemeinsame Kachel, ferne Kachel, eigene Regel
  assert.equal(t.triangles, (5 + 15 + 5 + 5) * 12);
  const own = t.list.find((q) => q.seen)!;
  t.select(v, 2); assert.equal(own.mesh.visible, false);
  open = true; t.select(v, 2); assert.equal(own.mesh.visible, true);
  assert.deepEqual(t.list.map((q) => q.mesh.castShadow).filter(Boolean).length, 1);
});
