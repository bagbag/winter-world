import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BODEN, INNEN, ORT, TISCH } from '../src/regions/stadt/modellbauklub/masse.ts';
import { HINEIN } from '../src/regions/stadt/modellbauklub/blende.ts';
import { DIELEN, plan } from '../src/regions/stadt/modellbauklub/plan.ts';
import { durchsDach, ende, gemeint, weg } from '../src/regions/stadt/modellbauklub/platz.ts';
import { haeuser } from '../src/regions/stadt/modellbauklub/welt.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { Geo } from '../src/view/geo.ts';
import { TOWN_X, TOWN_Z, heightAt } from '../src/world/layout.ts';
import { places } from '../src/world/places.ts';

const KLUB = plan.places![0]!;
/** Halber Öffnungswinkel, quer und hochkant */
const HALB = [32, 46].map((grad) => Math.tan((grad * Math.PI) / 360));
/** Blick, bevor man tippt */
const vorne = (halb: number) => { const e = ende(KLUB, halb, () => true); return weg(e, e.höhe, halb); };
const orte = places.filter((p) => p.region === 'region:stadt');

test('Auf der Anlage im Modellbauklub steht nur, was auf ihr Platz hat', () => {
  const g = new Geo();
  haeuser(g);
  assert.ok(g.parts.length > 0);
  for (const { at } of g.parts) assert.ok(Math.abs(at.elements[12]!) <= TOWN_X && Math.abs(at.elements[14]!) <= TOWN_Z, `Haus bei ${at.elements[12]}/${at.elements[14]}`);
});

test('Die Zahlen im Plan des Klubs passen zu seinen Maßen', () => {
  const nah = (a: number, b: number, was: string): void => assert.ok(Math.abs(a - b) < 0.02, `${was}: ${a} statt ${b}`);
  nah(DIELEN.x, ORT.x, 'x');
  nah(DIELEN.z, ORT.z, 'z');
  nah(DIELEN.ry, ORT.ry, 'Drehung');
  nah(DIELEN.w, INNEN.x * 2, 'Breite');
  nah(DIELEN.d, INNEN.z * 2, 'Tiefe');
  nah(DIELEN.y, BODEN, 'Höhe');
  assert.ok(KLUB.at.y > ORT.y + TISCH.y && KLUB.at.y < ORT.y + TISCH.y + 0.4, 'Blickpunkt über der Anlage');
});

test('Ein Tipp auf einen Ort der Anlage meint genau diesen, ein Tipp daneben keinen', () => {
  for (const halb of HALB) {
    const auge = vorne(halb).auge;
    const tippt = (x: number, y: number, z: number) => gemeint(auge.toArray(), new THREE.Vector3(x, y, z).applyMatrix4(HINEIN).sub(auge).normalize().toArray());
    for (const p of orte) assert.ok(tippt(p.at.x, heightAt(p.at.x, p.at.z), p.at.z), p.id);
    for (const id of ['ort:klub', 'ort:kirche', 'ort:see', 'ort:werkstatt', 'ort:sternwarte', 'ort:burgruine']) {
      const p = orte.find((o) => o.id === id)!;
      assert.equal(tippt(p.at.x, heightAt(p.at.x, p.at.z), p.at.z)?.id, id);
    }
    assert.ok(tippt(-60, 0, 10), 'Wald');
    assert.equal(tippt(0, 0, TOWN_Z * 1.4), null);
    assert.equal(gemeint(auge.toArray(), [0, 1, 0]), null);
  }
});

test('Durch die Mauer trifft kein Tipp die Anlage', () => {
  const mitte = new THREE.Vector3(KLUB.at.x, ORT.y + TISCH.y, KLUB.at.z), auge = (dx: number, dy: number, dz: number) => mitte.clone().add(new THREE.Vector3(dx, dy, dz));
  const trifft = (von: THREE.Vector3) => !!durchsDach(von.toArray(), mitte.clone().sub(von).normalize().toArray());
  assert.ok(trifft(auge(2.5, 5, 2.3)), 'von oben');
  for (const [x, z] of [[10, 0], [-10, 0], [0, 10], [0, -10]] as const) assert.ok(!trifft(auge(x, 2, z)), `flach von ${x}/${z}`);
  assert.ok(!trifft(auge(0, -2, 0.1)), 'von unten');
});

test('Auf dem Weg von der Anlage in die Stadt durchfliegt die Kamera nichts', () => {
  const { sight } = citySetting(new Shown(new World()));
  for (const p of orte) for (const halb of HALB) {
    const e = ende(p, halb, (a, b) => !sight.crowded(a.x, a.y, a.z, 0.4) && sight.clear(a.x, a.y, a.z, b.x, b.y, b.z, undefined, 0.88));
    for (let h = 65; h > e.höhe; h *= 0.98) {
      const { x, y, z } = weg(e, h, halb).auge;
      assert.ok(y > heightAt(x, z) + 2 && !sight.crowded(x, y, z, 0.6), `${p.id} bei Bildhöhe ${h.toFixed(1)}`);
    }
  }
});

test('Von jedem Ziel aus beginnt das Sinken genau vor der Anlage', () => {
  for (const halb of HALB) {
    const ruhe = vorne(halb).auge;
    for (const p of orte) {
      const { auge } = weg(ende(p, halb, () => true), ende(KLUB, halb, () => true).höhe / HINEIN.getMaxScaleOnAxis(), halb);
      assert.ok(auge.applyMatrix4(HINEIN).distanceTo(ruhe) < 0.01, `${p.id}: ${auge.distanceTo(ruhe)}`);
    }
  }
});
