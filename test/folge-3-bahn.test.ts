import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PLÄTZE, RUTSCHE } from '../src/folge/huegel.ts';
import { KOPF, rutscht } from '../src/regions/wollweiden/land/huegel.ts';
import { Geo } from '../src/view/geo.ts';

/** Die Bahn ist gemessen und nicht gerechnet: Wird der Kopf umgebaut, muss sie mit. */
test('Krümel steht und rutscht auf Mütze, Stirn und Nase, nicht darin und nicht darüber', () => {
  const netz = (s: (typeof KOPF)[keyof typeof KOPF]): THREE.Mesh => { const g = new Geo(); s[0]!.draw(g); return new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); };
  const schädel = netz(KOPF.schädel), mütze = netz(KOPF.mütze), bommel = netz(KOPF.bommel);
  rutscht(mütze, bommel, 0);
  for (const m of [schädel, mütze]) m.updateMatrixWorld(true);
  const strahl = new THREE.Raycaster(), unten = new THREE.Vector3(0, -1, 0);
  for (const [x, y, z] of [...RUTSCHE, ...Object.values(PLÄTZE)]) {
    strahl.set(new THREE.Vector3(x, 8, z), unten);
    const oben = strahl.intersectObjects([schädel, mütze])[0]!.point.y;
    assert.ok(Math.abs(oben - y) < 0.12, `bei ${x}, ${z}: ${y} statt ${oben.toFixed(2)}`);
  }
});
