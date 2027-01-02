import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bild } from '../src/view/fein.ts';
import { Geo, bake, type Festes } from '../src/view/geo.ts';
import { Maske } from '../src/view/masken.ts';
import { Tiles } from '../src/view/tiles.ts';
import { View } from '../src/view/view.ts';
const box = (x: number, n = 5) => { const g = new Geo(); for (let i = 0; i < n; i++) g.box(1, 1, 1, x + i * 0.1, 0, 10, 0xffffff); return g; };
test('Eine leere Form kommt nicht ins Netz', () => {
  const g = new Geo().add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)), 0, 0, 0, 1, 1, 1, 0xffffff);
  assert.ok(g.empty);
});
test('Orte einer Kachel teilen ein Netz, Orte mit eigener Regel nicht', () => {
  const t = new Tiles([box(10)], new THREE.MeshBasicMaterial()), cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900);
  cam.position.set(20, 10, 40); cam.lookAt(20, 0, 10); cam.updateMatrixWorld();
  const v = new View().set(cam, new THREE.Vector3(20, 0, 10), 800, true);
  let open = false;
  const vorher = { ...bild };
  Object.assign(bild, { view: v, sonne: null });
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
  t.select(2); assert.equal(own.mesh.visible, false);
  open = true; t.select(2); assert.equal(own.mesh.visible, true);
  assert.deepEqual(t.list.map((q) => q.mesh.castShadow).filter(Boolean).length, 1);
  Object.assign(bild, vorher);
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
  const t = new Tiles([], new THREE.MeshBasicMaterial()), stück = new Tiles([], new THREE.MeshBasicMaterial()), v = { look: { x: 0, z: 0 } } as unknown as View;
  for (const q of [t, stück]) q.later(10, 10, () => g);
  while (stück.work(v, Infinity));
  let bilder = 0;
  while (t.work(v, 0.05)) assert.ok(bilder++ < 10000);
  assert.ok(bilder > 3, 'Alles in einem Bild');
  const netz = t.list[0]!.mesh.geometry, ganz = stück.list[0]!.mesh.geometry;
  for (const k of ['position', 'normal', 'color', 'aMat']) assert.deepEqual(netz.getAttribute(k).array, ganz.getAttribute(k).array, k);
  assert.deepEqual(netz.index!.array, ganz.index!.array);
  // Die Zellen stellen nur um: Vorn in der Liste steht jedes gebaute Dreieck genau einmal.
  const dreiecke = (q: THREE.BufferGeometry, n: number): string[] => {
    const p = q.getAttribute('position').array, i = q.index?.array;
    return Array.from({ length: n }, (_, k) => [0, 1, 2].map((e) => (i ? i[k * 3 + e]! : k * 3 + e) * 3).map((a) => `${p[a]! + 0}/${p[a + 1]! + 0}/${p[a + 2]! + 0}`).join(' ')).sort();
  }, einzeln = bake(g.parts, true, false);
  assert.ok(t.list[0]!.zelle.kinder.length > 1, 'So viele Teile liegen in mehreren Zellen');
  assert.deepEqual(dreiecke(netz, 3000 * 12), dreiecke(einzeln, 3000 * 12));
  einzeln.computeBoundingBox();
  assert.ok(netz.boundingBox!.equals(einzeln.boundingBox!));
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
    Object.assign(bild, { view, sonne: { texel: 0.1, trifftKasten: () => true, istLicht: (f: unknown) => f === licht } });
    t.select(1);
    assert.equal(mesh.visible && mesh.castShadow, true);
    assert.equal(mesh.intersectsFrustum(view.frustum), da);
    assert.equal(mesh.intersectsFrustum(licht), true);
  }
  Object.assign(bild, vorher);
});
test('Kommt zu einer Kachel ein Netz dazu, wählen ihre übrigen neu', () => {
  // So schwer, dass die Kachel in mehrere Netze zerfällt
  const g = new Geo(), t = new Tiles([], new THREE.MeshBasicMaterial()), v = { look: { x: 0, z: 0 } } as unknown as View;
  for (let i = 0; i < 7200; i++) g.box(0.5, 1, 0.5, 2 + (i % 75), 0, 2 + ((i * 7) % 75), 0xffffff);
  t.later(10, 10, () => g);
  while (!t.list.length) t.work(v, Infinity);
  const [erste] = t.list, weit = erste!.whole.clone();
  erste!.ruht = true;
  while (t.list.length < 2) t.work(v, Infinity);
  assert.ok(!weit.equals(erste!.whole), 'Die Kachel ist gewachsen');
  assert.equal(erste!.ruht, false);
});
test('Mit Paket zeichnet eine Kachel nur, was darin steht, ohne passendes alles', async () => {
  const g = new Geo(), vorher = { ...bild }, cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900);
  for (let i = 0; i < 300; i++) g.box(1, 1, 1, 2 + (i % 20) * 3, 0, 2 + Math.floor(i / 20) * 3, 0xffffff);
  cam.position.set(30, 120, 160);
  cam.lookAt(30, 0, 20);
  const view = new View().set(cam, new THREE.Vector3(30, 0, 20), 800, true), sonne = { texel: 0.5, punkt: 0.5, dir: new THREE.Vector3(0, 1, 0), trifftKasten: () => true, istLicht: () => false };
  for (const passt of [true, false]) {
    const t = new Tiles([g], new THREE.MeshBasicMaterial()), [kachel] = t.list, stand = t.stand(t.namen[0]!), n = stand.dreiecke as number[];
    Object.assign(bild, { view, sonne });
    t.lade(async () => Maske.schreib({ ...stand, lage: stand.lage + (passt ? 1e-6 : 0.5) }, (_, teil) => Array.from({ length: n[teil]! }, (_, i) => (i < 2 ? 1 : 0))), () => 0);
    for (let i = 0; i < 40; i++) {
      t.select(1);
      t.work(view, 50);
      await new Promise((ok) => setTimeout(ok));
    }
    t.select(1);
    const { fern, wurf, bau } = kachel!, summe = (s: { n: number; counts: Int32Array }): number => s.counts.subarray(0, s.n).reduce((a, b) => a + b, 0) / 3;
    assert.equal(t.passend, passt ? 1 : 0);
    if (passt) {
      assert.ok(fern!.an && wurf!.an && !kachel!.mesh.visible);
      assert.deepEqual([summe(fern!.bild), summe(wurf!.schatten)], [600, 600]);
    } else {
      assert.ok(!fern && !wurf && !bau && kachel!.mesh.visible);
      assert.equal(summe(kachel!.bild), 3600);
    }
  }
  Object.assign(bild, vorher);
});
test('Eine Liste, von der nichts bleibt, hängt nicht im Baum', async () => {
  const g = new Geo(), vorher = { ...bild }, cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900);
  g.box(1, 1, 1, 10, 0, 10, 0xffffff);
  cam.position.set(10, 120, 160);
  cam.lookAt(10, 0, 10);
  const view = new View().set(cam, new THREE.Vector3(10, 0, 10), 800, true), sonne = { texel: 0.5, punkt: 0.5, dir: new THREE.Vector3(0, 1, 0), trifftKasten: () => true, istLicht: () => false };
  const t = new Tiles([g], new THREE.MeshBasicMaterial()), [kachel] = t.list;
  Object.assign(bild, { view, sonne });
  try {
    t.lade(async (k) => Maske.schreib(t.stand(k), (_, teil) => new Uint8Array(t.stand(k).dreiecke[teil]!)), () => 0);
    for (let i = 0; i < 40; i++) {
      t.select(1);
      t.work(view, 50);
      await new Promise((ok) => setTimeout(ok));
    }
    t.select(1);
    assert.ok(kachel!.fern && kachel!.wurf && !kachel!.mesh.visible, 'alles verdeckt: Die leeren Listen gelten');
    // Beim Stufenwechsel zeichnet die Engine aus Netzen im Baum ein Dreieck (`probedreieck`), das eine leere Liste nicht hat.
    assert.deepEqual(t.group.children.filter((o) => !(o as THREE.Mesh).geometry.index!.count), []);
  } finally {
    Object.assign(bild, vorher);
  }
});
test('Eigener Werkstoff bleibt in jeder Liste erhalten, steht für sich und wirft nur auf Wunsch Schatten', async () => {
  const kacheln = new THREE.MeshBasicMaterial(), vorher = { ...bild }, cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900);
  cam.position.set(20, 120, 160);
  cam.lookAt(20, 0, 10);
  const view = new View().set(cam, new THREE.Vector3(20, 0, 10), 800, true), sonne = { texel: 0.5, punkt: 0.5, dir: new THREE.Vector3(0, 1, 0), trifftKasten: () => true, istLicht: () => false };
  for (const schatten of [true, false]) {
    const g: Festes = box(20), material = new THREE.MeshBasicMaterial();
    g.eigen = { name: 'eigen', material, schatten };
    const t = new Tiles([box(10), g], kacheln), q = t.list.find((n) => n.bau!.kachel === 'eigen')!;
    assert.deepEqual([t.list.length, q.mesh.material, q.mesh.receiveShadow, t.farCasters(0).length], [2, material, schatten, schatten ? 2 : 1]);
    Object.assign(bild, { view, sonne });
    try {
      t.lade(async (k) => Maske.schreib(t.stand(k), (_, teil) => new Uint8Array(t.stand(k).dreiecke[teil]!).fill(1)), () => 0);
      for (let i = 0; i < 40; i++) {
        t.select(1);
        t.work(view, 50);
        await new Promise((ok) => setTimeout(ok));
        // So sieht es aus, wenn die Grafikkarte alles schon einmal gezeichnet hat: Nur im Werkstoff der Kacheln fährt es im Zug mit.
        for (const o of t.group.children) if ('oben' in o) o.oben = true;
      }
      assert.ok(q.fern!.an && q.fern!.mesh.visible);
      assert.deepEqual([q.fern!.mesh.material, q.fern!.mesh.receiveShadow, q.fern!.mesh.parent, q.mesh.parent], [material, schatten, t.group, t.group]);
      assert.equal(!!q.wurf?.an, schatten);
      assert.equal(t.list.find((n) => n !== q)!.fern!.mesh.parent, null);
    } finally {
      Object.assign(bild, vorher);
    }
  }
});
