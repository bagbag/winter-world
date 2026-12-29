// Rechenzeit: 7 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { spiel } from './ueberraschungen-welt.ts';

test('Brennt alles, dreht sich der Blick nie mit einem Ruck, auch nicht, wenn sie sich an ihrem Platz umsieht', () => {
  const { w, view, rig, run } = spiel(18.8), q = new THREE.Quaternion();
  for (let i = 0; i < 60 * 30; i++) w.step(1 / 30);
  w.hour = 21;
  view.order({ kind: 'überraschung', was: 'hölzer' });
  run(1);
  q.copy(rig.cam.quaternion);
  let weit = 0, wann = 0, t = 0;
  run(150, () => {
    const grad = (q.angleTo(rig.cam.quaternion) * 180) / Math.PI;
    t += 1 / 15;
    if (grad > weit) (weit = grad), (wann = t);
    q.copy(rig.cam.quaternion);
  });
  // Hier dauert ein Bild 1/15 s, im Spiel ein Viertel davon.
  assert.ok(weit < 9, `${weit.toFixed(1)}° in einem Bild nach ${wann.toFixed(0)} s`);
});
