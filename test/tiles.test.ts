import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bild, ordnen } from '../src/view/fein.ts';
import { Geo, bake } from '../src/view/geo.ts';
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
test('Gemeinsame Ecken ergeben dieselben Dreiecke wie einzelne', () => {
  const g = new Geo(), two = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), color = new Float32Array(36 * 3).fill(1);
  // Eine Fläche halb rot: Gleiche Lage und Richtung, aber andere Farbe darf nicht zusammenfallen.
  color.set([1, 0, 0, 1, 0, 0, 1, 0, 0]);
  two.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.box(1, 2, 3, 4, 0, 0, 0x336699, { ry: 0.4 }).ball(1, 0, 3, 0, 0xffffff, { glow: 1 }).cyl(0.5, 1, 2, -3, 0, 1, 0xaa3300).roof(2, 1, 3, 0, 5, 0, 0x884422).add(two, 9, 0, 0, 1, 1, 1, 0xffffff);
  for (const packed of [false, true]) {
    const single = bake(g.parts, packed, false), shared = bake(g.parts, packed, true), index = shared.index!;
    assert.equal(index.count, single.getAttribute('position').count);
    assert.ok(shared.getAttribute('position').count < 0.6 * index.count);
    for (const [name, a] of Object.entries(single.attributes)) {
      const b = shared.getAttribute(name), k = a.itemSize;
      const spread = Array.from(index.array).flatMap((i) => Array.from(b.array.slice(i * k, i * k + k)));
      // −0 und 0 sind dieselbe Lage.
      assert.deepEqual(spread.map((v) => v + 0), Array.from(a.array, (v) => v + 0), name);
    }
  }
});
test('Jede Ecke hat eine Normale, auch an Flächen ohne Ausdehnung', () => {
  const flat = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 0, 0], 3));
  flat.computeVertexNormals();
  for (const packed of [false, true]) {
    const n = bake(new Geo().add(flat, 0, 0, 0, 1, 1, 1, 0xffffff).parts, packed).getAttribute('normal');
    for (let i = 0; i < n.count; i++) assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.9);
  }
});
test('In Häppchen nachgereicht entsteht dasselbe Netz wie am Stück', () => {
  const g = new Geo();
  for (let i = 0; i < 3000; i++) g.box(0.1 + ((i * 37) % 101) / 50, 1 + (i % 3), 0.5, 10 + (i % 50), 0, 10 + (i % 29), i * 911);
  const t = new Tiles([], new THREE.MeshBasicMaterial()), v = { look: { x: 0, z: 0 } } as unknown as View;
  t.later(10, 10, () => g);
  let bilder = 0;
  while (t.work(v, 0.05)) assert.ok(bilder++ < 10000);
  assert.ok(bilder > 3, 'Alles in einem Bild');
  const netz = t.list[0]!.mesh.geometry, ganz = bake(ordnen(g.parts).parts, true);
  for (const k of ['position', 'normal', 'color', 'aMat']) assert.deepEqual(netz.getAttribute(k).array, ganz.getAttribute(k).array, k);
  assert.deepEqual(netz.index!.array, ganz.index!.array);
  ganz.computeBoundingBox();
  assert.ok(netz.boundingBox!.equals(ganz.boundingBox!));
});
test('Was nur Schatten ins Bild wirft, zeichnet die Kamera nicht', () => {
  const t = new Tiles([box(10)], new THREE.MeshBasicMaterial()), { mesh } = t.list[0]!, licht = new THREE.Frustum(), vorher = { ...bild };
  const blick = (x: number): View => {
    const cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900);
    cam.position.set(x, 10, 40);
    cam.lookAt(x, 0, 10);
    return new View().set(cam, new THREE.Vector3(x, 0, 10), 800, true);
  };
  for (const [x, da] of [[10, true], [60, false]] as const) {
    const view = blick(x);
    Object.assign(bild, { view, sonne: { trifftKasten: () => true, istLicht: (f: unknown) => f === licht } });
    t.select(view, 1);
    assert.equal(mesh.visible && mesh.castShadow, true);
    assert.equal(mesh.intersectsFrustum(view.frustum), da);
    assert.equal(mesh.intersectsFrustum(licht), true);
  }
  Object.assign(bild, vorher);
});
