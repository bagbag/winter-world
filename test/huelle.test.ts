import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { kasten, kastenBei, kugel } from '../src/view/huelle.ts';

/** Kacheln und Zellen ordnen ihre Teile danach. Schon ein anderes letztes Bit ergäbe andere Netze. */
test('Kasten und Kugel sind dieselben wie bei three, auch ohne Ecken', () => {
  const lage = new THREE.Matrix4().compose(new THREE.Vector3(311.7, -2.3, 48.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -0.7)), new THREE.Vector3(1.3, 0.2, -2.1));
  for (const form of [() => new THREE.TorusKnotGeometry(1, 0.3, 40, 7), () => new THREE.BoxGeometry(2, 3, 4).translate(5, 0, -1), () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3))]) {
    const wir = form(), three = form();
    three.computeBoundingBox();
    three.computeBoundingSphere();
    assert.deepEqual(kasten(wir), three.boundingBox);
    assert.deepEqual(kugel(wir), three.boundingSphere);
    assert.deepEqual(kastenBei(wir, lage, new THREE.Box3()), three.boundingBox!.clone().applyMatrix4(lage));
  }
});
