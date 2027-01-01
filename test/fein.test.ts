import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { QUALITY } from '../src/view/engine.ts';
import { anfang, bild, ecken, ordnen, sammelnetz } from '../src/view/fein.ts';
import { Geo, bake } from '../src/view/geo.ts';
import { Movers } from '../src/view/movers.ts';
import { SunShadow, type FarShadow } from '../src/view/shadows.ts';
import { View } from '../src/view/view.ts';

/** Kamera blickt aus `dist` auf den Nullpunkt, die Sonne steht im Westen. */
function blick(dist: number) {
  const cam = new THREE.PerspectiveCamera(32, 1.6, 0.5, 2500), light = new THREE.DirectionalLight();
  cam.position.set(0, dist * 0.6, dist * 0.8);
  cam.lookAt(0, 0, 0);
  light.shadow.mapSize.set(1024, 1024);
  const view = new View().set(cam, new THREE.Vector3(), 750, true), sonne = new SunShadow(light, { update: () => undefined } as unknown as FarShadow);
  sonne.update({} as THREE.WebGLRenderer, view, new THREE.Vector3(-1, 0.5, 0));
  return { cam, view, sonne, licht: light.shadow.getFrustum() };
}

test('Schatten zählen, solange sie ins Bild fallen, auch wenn der Körper selbst draußen ist', () => {
  const { view, sonne } = blick(40), ball = (x: number, y: number, r = 1) => new THREE.Sphere(new THREE.Vector3(x, y, 0), r);
  // Westlich des Bildes, sein Schatten fällt nach Osten mitten hinein.
  assert.equal(view.frustum.intersectsSphere(ball(-24, 12)), false);
  assert.equal(sonne.trifft(-24, 12, 0, 1), true);
  // Ebenso weit im Osten: Der Schatten läuft vom Bild weg.
  assert.ok(sonne.frustum.intersectsSphere(ball(24, 12)));
  assert.equal(sonne.trifft(24, 12, 0, 1), false);
  assert.equal(sonne.trifftKasten(new THREE.Box3(new THREE.Vector3(-25, 11, -1), new THREE.Vector3(-23, 13, 1))), true);
  assert.equal(sonne.trifftKasten(new THREE.Box3(new THREE.Vector3(23, 11, -1), new THREE.Vector3(25, 13, 1))), false);
});

test('Ein Sammelnetz zeichnet, was zu sehen ist: ganz auf mittel, ohne Kleinstes auf niedrig, im Schatten genauso', () => {
  const g = new Geo();
  g.box(0.02, 0.02, 0.02, 0, 1, 0, 0xffffff).box(0.4, 0.4, 0.4, 0, 0.5, 0, 0xffffff).box(3, 3, 3, 0, 0, 0, 0xffffff);
  const { parts, folge } = ordnen(g.parts), form = bake(parts), n = form.getAttribute('position').count, b = new THREE.BatchedMesh(3, n, 0, new THREE.MeshBasicMaterial());
  b.addGeometry(form);
  // Im Bild; hinter der Kamera; westlich des Bildes mit Schatten darin
  for (const [x, y, z] of [[0, 0, 0], [0, 200, 300], [-60, 30, 0]] as const) b.setMatrixAt(b.addInstance(0), new THREE.Matrix4().makeTranslation(x, y, z));
  sammelnetz(b, [folge]);
  const { cam, view, sonne, licht } = blick(100), counts = (): number[] => {
    const l = b as unknown as { _multiDrawCount: number; _multiDrawCounts: Int32Array };
    return [...l._multiDrawCounts.subarray(0, l._multiDrawCount)].map((c) => c / 36);
  };
  const vorher = { ...bild };
  try {
    for (const [q, im, schatten] of [['mittel', [3], [3, 3]], ['niedrig', [2], [2, 2]]] as const) {
      Object.assign(bild, { view, sonne, fein: QUALITY[q].fein });
      // Erst der Schatten, dann das Bild, wie three zeichnet
      const args = [{}, null, cam, b.geometry, b.material, null] as unknown as Parameters<THREE.BatchedMesh['onBeforeRender']>;
      assert.equal(b.intersectsFrustum(licht), true);
      assert.deepEqual(counts(), schatten, `${q}, Schatten`);
      assert.equal(b.intersectsFrustum(view.frustum), true);
      b.onBeforeRender(...args);
      assert.deepEqual(counts(), im, `${q}, Bild`);
    }
  } finally {
    Object.assign(bild, vorher);
  }
});

test('Ein Seil aus kurzen Stücken bleibt, auch wo gleich dünne einzelne Teile entfallen', () => {
  const g = new Geo(), teil = 24 * 3;
  for (let i = 0; i < 6; i++) g.beam([i * 2, 3, 0], [i * 2 + 0.8, 3, 0], 0.045, 0x2b3035);
  // Das Seil knickt leicht, und seine Stücke überlappen sich etwas.
  for (let i = 0; i < 10; i++) g.beam([i * 0.8, 5 + (i % 2) * 0.1, 0], [i * 0.8 + 0.82, 5 + ((i + 1) % 2) * 0.1, 0], 0.045, 0x2b3035);
  g.box(2, 2, 2, 0, 0, 0, 0xffffff);
  const { folge } = ordnen(g.parts);
  assert.equal(folge.leinen, 10);
  assert.equal(ecken(folge, 0.5) - anfang(folge, 0.01), 10 * teil + 36, 'Seil und Würfel, sonst nichts');
  assert.equal(ecken(folge, 0.5) - anfang(folge, 0.5), 36, 'Mit derselben Grenze wie alles andere entfällt auch das Seil');
});

test('Ein fernes Teil, das wächst, erscheint in demselben Bild', () => {
  for (const [klein, groß] of [[0, 1], [0.05, 1], [1, 3]] as const) for (let start = 1; start < 5; start++) {
    const m = new Movers(), o = m.add((g) => void g.box(1, 1, 1, 0, 0, 0, 0xffffff), 0), auge = { x: 0, y: 0, z: groß * 50, distance: 0, calm: false, camera: new THREE.PerspectiveCamera() };
    const zeige = (): void => void (m.begin(auge, false), m.update(0, auge, 40, true, new THREE.Box3()));
    const netz = m.finish(new THREE.MeshBasicMaterial(), new THREE.Group())!;
    o.scale.setScalar(klein);
    for (let i = 0; i < start; i++) zeige();
    assert.equal(netz.getVisibleAt(0), false);
    o.scale.setScalar(groß);
    zeige();
    assert.equal(netz.getVisibleAt(0), true, `${klein} auf ${groß} nach ${start} Bildern`);
  }
});
