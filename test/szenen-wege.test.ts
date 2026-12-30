import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { OBB } from 'three/addons/math/OBB.js';
import { Events } from '../src/sim/events.ts';
import { BALL, BROCKEN, BÄUMCHEN, FLIEGER, HUT, LIPPE, SKIER, SZENEN, blase, brocken, flieger, landung, mütze, schneeball } from '../src/sim/szenen.ts';
import { abwurf } from '../src/regions/buecherkuppen/bibliothek/index.ts';
import { regionBlocks } from '../src/view/camera/city.ts';
import { Sight } from '../src/view/camera/sight.ts';
import { cityTerrain, citySolids, treeSolid } from '../src/view/camera/solids.ts';
import { plantTrees } from '../src/view/nature.ts';
import { Szenen } from '../src/view/szenen.ts';
import type { World } from '../src/sim/world.ts';
import { TREE, heightAt } from '../src/world/layout.ts';
import { landRoads, ring } from '../src/world/table/network.ts';
import { landWald } from '../src/world/wald.ts';

/** Alles Feste am Tisch, auch die Bäume der Landschaft, die der Kamera nicht im Weg stehen */
const fest = new Sight(cityTerrain, [...citySolids(plantTrees(), regionBlocks()), ...landWald().map(({ x, z, s }) => treeSolid({ x, z, s, kind: 0 }))]);
const frei = ({ x, y, z }: { x: number; y: number; z: number }, r: number): boolean => !fest.crowded(x, y, z, r, -1e3);
const T = 0.1;
const sagt = (was: string, t: number, p: { x: number; y: number; z: number }): string => `${was} bei ${t.toFixed(1)} s: ${p.x.toFixed(0)} ${p.y.toFixed(1)} ${p.z.toFixed(0)}`;

test('Was hier als fest gilt, enthält Bücherstapel und Wald', () => {
  assert.ok(!frei({ x: -243, y: 15, z: -181 }, 0.4) && !frei({ x: -47, y: heightAt(-47, -123) + 5.7, z: -123 }, 6.4));
});

test('Der Schneeball rollt auf dem Boden, trifft weder Baum noch Haus noch Gleis und liegt am Ende eben', () => {
  for (let t = 0.6; t < BALL.platzt; t += T) {
    const b = schneeball(t);
    assert.ok(frei(b, b.r), sagt('streift etwas', t, b));
    // Skier und Bäumchen ragen weit heraus und drehen sich mit, wie in `view/szenen.ts`.
    const v = schneeball(t + 0.1), lage = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.roll, Math.atan2(v.x - b.x, v.z - b.z), 0, 'YXZ'));
    for (const [wo, ende] of [...SKIER, ...BÄUMCHEN.map(([w, k]) => [w, 1 + 0.68 * k] as const)]) for (const k of [1.2, ende]) {
      const p = new THREE.Vector3(...wo).setLength(k * b.r).applyQuaternion(lage).add(b);
      assert.ok(frei(p, 0.3) && ring.nearest(p.x, p.z).d > 3, sagt('bleibt hängen', t, p));
    }
    let luft = Infinity;
    for (let i = -8; i <= 8; i++) for (let k = -8; k <= 8; k++) {
      const x = (i / 8) * b.r, z = (k / 8) * b.r;
      if (x * x + z * z < b.r * b.r) luft = Math.min(luft, b.y - Math.sqrt(b.r * b.r - x * x - z * z) - heightAt(b.x + x, b.z + z));
    }
    assert.ok(luft < 0.05 && luft > -0.2 * b.r, `${sagt('Abstand zum Boden', t, b)}: ${luft.toFixed(2)}`);
    assert.ok(ring.nearest(b.x, b.z).d > b.r + 1.5 && landRoads.every((q) => q.path.nearest(b.x, b.z).d > b.r + 2), sagt('auf Gleis oder Straße', t, b));
  }
  const { x, z } = schneeball(BALL.platzt), h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => heightAt(x + 5 * Math.cos(i * Math.PI / 4), z + 5 * Math.sin(i * Math.PI / 4)));
  assert.ok(Math.max(...h) - Math.min(...h) < 2.5, `unten geht es noch ${(Math.max(...h) - Math.min(...h)).toFixed(1)} bergab`);
});

test('Papierflieger gehen von der Rampe ab, kommen überall vorbei und liegen am Ende einzeln auf freier Fläche', () => {
  abwurf().von.forEach((v, k) => assert.ok(Math.abs(v - LIPPE[k]!) < 0.05, 'Die Rampe steht woanders'));
  for (let i = 0; i < FLIEGER; i++) {
    const ab = landung(i) - landung(0) + 0.01, start = flieger(ab, i);
    assert.ok(start.da > 0 && frei(start, 0.3), sagt(`Flieger ${i} startet`, ab, start));
    for (let t = ab; t < landung(i); t += T) {
      const p = flieger(t, i), weg = t - ab;
      assert.ok(frei(p, weg < 1.5 ? 0.4 : 2.5), sagt(`Flieger ${i}`, t, p));
      assert.ok(p.y > heightAt(p.x, p.z) + 1.1, sagt(`Flieger ${i} am Boden`, t, p));
    }
    const { x, z } = flieger(landung(i) + 0.1, i);
    assert.ok(ring.nearest(x, z).d > 5 && landRoads.every((q) => q.path.nearest(x, z).d > 5), `${i} liegt auf Gleis oder Straße`);
  }
});

test('Kein Papierflieger berührt einen anderen, weder in der Schlange noch im Flug noch am Boden', () => {
  // Gemessen an dem, was wirklich gezeichnet wird: Größe und Lage jedes Fliegers
  const bild = new Szenen(), netz = bild.group.children.find((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh && m.count === FLIEGER)!, s = { t: 0 };
  const w = { hour: 12, events: { szenen: new Map([['flieger', s]]) } } as unknown as World;
  netz.geometry.computeBoundingBox();
  const lage = new THREE.Matrix4(), fehler: string[] = [];
  for (s.t = 0.05; s.t < SZENEN.flieger.dauer - 1.3; s.t += T) {
    bild.update(w, false);
    const da = Array.from({ length: FLIEGER }, (_, i) => i).filter((i) => flieger(s.t, i).da > 0).map((i) => (netz.getMatrixAt(i, lage), new OBB().fromBox3(netz.geometry.boundingBox!).applyMatrix4(lage)));
    da.forEach((a, i) => da.slice(0, i).forEach((b, k) => { if (a.intersectsOBB(b)) fehler.push(`${k} und ${i} bei ${s.t.toFixed(1)} s`); }));
  }
  assert.deepEqual(fehler, []);
});

test('Was vom Schneeball wegfliegt, bleibt vom Gleis', () => {
  for (let t = BALL.platzt; t < BALL.sinkt; t += T) for (let i = 0; i < BROCKEN; i++) {
    const p = brocken(t, i);
    assert.ok(p.r < 0.01 || ring.nearest(p.x, p.z).d > 1.2 + p.r, sagt(`Brocken ${i}`, t, p));
  }
});

test('Seifenblase und Mütze streifen weder Dach noch Baum', () => {
  for (let t = 0.5; t < SZENEN.blase.dauer; t += T) {
    const b = blase(t);
    assert.ok(frei(b, b.r) && b.y - b.r > heightAt(b.x, b.z), sagt('Blase', t, b));
  }
  // Mit dem Ballon über dem Baum, von weiter her und nachts, wenn er am Boden steht
  for (const stunde of [12.2, 13, 13.4, 21]) for (let t = 0.5; t < HUT.fort; t += T) {
    const m = mütze(t, Events.balloon(stunde + (t * 24) / 660));
    // Über dem Baum soll sie aufsitzen.
    if (Math.hypot(m.x - TREE[0], m.z - TREE[1]) < 4) continue;
    assert.ok(frei(m, 1.8), sagt(`Mütze um ${stunde}`, t, m));
  }
});
