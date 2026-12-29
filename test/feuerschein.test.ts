import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { brände, stülpt, zündeAlle } from '../src/sim/streichholz.ts';
import { World } from '../src/sim/world.ts';
import { Feuerschein } from '../src/view/loeschen/feuerschein.ts';
import { hölzer } from '../src/world/wald.ts';

test('Der Feuerschein bleibt bei wenigen Lampen, springt nie und endet mit dem Feuer', () => {
  const w = new World(), schein = new Feuerschein(hölzer()), ort = new THREE.Vector3(), DT = 1 / 30;
  const bild = () => { w.step(DT); return schein.update(new Map(brände(w)), (i) => { const h = hölzer()[i]!; return ort.set(h.x, h.y + 7 * h.hoch, h.z); }, w.time, DT, true).map((l) => ({ ...l })); };
  assert.equal(bild().length, 0);
  assert.equal(schein.mesh.visible, false);
  zündeAlle(w);
  let vor = bild(), meiste = 0;
  // Erst die ganze Welle, dann gehen reihum alle aus.
  for (let n = 0; n < 34 * 30; n++) {
    if (n > 15 * 30 && n % 2 === 0) stülpt(w, (n / 2) % hölzer().length);
    const jetzt = bild();
    meiste = Math.max(meiste, jetzt.length);
    for (const l of jetzt) {
      const alt = vor.find((q) => q.color === l.color);
      assert.ok(Math.abs(l.power - (alt?.power ?? 0)) < 0.4, 'Licht springt');
      if (alt && Math.min(alt.power, l.power) > 0.05) assert.ok(Math.hypot(l.x - alt.x, l.z - alt.z) < 0.8, `Lampe springt um ${Math.hypot(l.x - alt.x, l.z - alt.z)}`);
    }
    vor = jetzt;
  }
  assert.ok(meiste > 40 && meiste <= 90, `${meiste} Lampen`);
  for (const [i] of brände(w)) stülpt(w, i);
  for (let n = 0; n < 45 * 30; n++) vor = bild();
  assert.equal(vor.length, 0);
  assert.equal(schein.mesh.visible, false);
});
