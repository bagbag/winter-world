// Rechenzeit: 30 s, alle Züge fahren zehn Minuten nach Fahrplan, jeder mit eigener Kamera
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { pose } from '../src/core/path.ts';
import { network } from '../src/regions/network.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import type { Solid } from '../src/view/camera/sight.ts';
import { ringTrain, train, type Subject } from '../src/view/camera/subjects.ts';
import { roehren } from '../src/view/table/roehren.ts';
import { heightAt } from '../src/world/layout.ts';

const DT = 1 / 30, o = pose();
const steckt = (q: Solid, c: THREE.Vector3): boolean => {
  if (q.kind !== 'quader' || c.y < q.y0 - 0.2 || c.y > q.y1 + 0.2) return false;
  const x = c.x - q.x, z = c.z - q.z, s = Math.sin(q.ry), k = Math.cos(q.ry);
  return Math.abs(x * k - z * s) < q.w / 2 + 0.2 && Math.abs(x * s + z * k) < q.d / 2 + 0.2;
};

test('Echter Fahrplan: Die Kamera vor der Lok steckt nie in einem Fahrzeug, auch nicht, wenn vorn ein Zug wartet', () => {
  const w = new World(network.lines[0]!.trains), set = citySetting(new Shown(w)), stats: Record<string, { fahrten: number; blenden: number }> = {}, fehler: string[] = [];
  const alle = [...w.rail.trains.map((_, i) => train(w, i)), ...w.ring.trains.map((_, i) => ringTrain(w, i))].map((s: Subject) => ({ s, rig: null as CameraRig | null, rohr: null as typeof set.sight.rohr, an: false, zu: false }));
  for (let t = 0; t < 605; t += DT) {
    w.step(DT);
    // Dazwischen ist kein Zug bei einem Tunnel. Um 530 s wartet der Kurze Freitag im Salzstollen hinter dem Zug am Bahnsteig.
    if (t > 150 && t < 325) continue;
    let wagen: readonly Solid[] | null = null;
    for (const k of alle) {
      // Nur um die Tunnel herum schaut überhaupt eine Kamera zu.
      k.s.gleis!()!.at(0, 0, o);
      const nah = roehren.some((r) => r.mund.some((m) => Math.hypot(m.x - o.x, m.z - o.z) < 95));
      if (!nah) { k.rig = null; continue; }
      if (!k.rig) {
        k.rig = new CameraRig(new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), set);
        k.rig.resize(1280, 720);
        k.rig.jump({ x: o.x, z: o.z, yaw: 0.6, pitch: 0.5, dist: 30 }, true);
        k.rig.follow(k.s, 30, 'Zug', false);
        k.rig.lande();
        k.rohr = null;
        k.an = k.zu = false;
      }
      set.sight.rohr = k.rohr;
      k.rig.update(DT, false);
      k.rohr = set.sight.rohr;
      const e = (stats[k.s.key] ??= { fahrten: 0, blenden: 0 }), an = k.rig.voraus, zu = k.rig.veil > 0;
      if (an && !k.an) e.fahrten++;
      if (zu && !k.zu) e.blenden++;
      if (process.env.ZEIG && (an !== k.an || zu !== k.zu)) console.log(t.toFixed(1), k.s.key, 'voraus', an, 'Blende', zu, 'v', k.s.gleis!()!.v.toFixed(1), [o.x, o.z].map((n) => n.toFixed(0)).join());
      [k.an, k.zu] = [an, zu];
      if (k.rig.veil > 0.9) continue;
      const c = k.rig.cam.position, q = (wagen ??= set.movers(0).filter((q) => q.of)).find((q) => steckt(q, c));
      if (c.y < heightAt(c.x, c.z) && !roehren.some((r) => { const n = r.path.nearest(c.x, c.z); return n.d < 1 && n.s > r.von - 5 && n.s < r.bis + 5; })) fehler.push(`${k.s.key} im Fels bei ${t.toFixed(1)} s`);
      if (q) fehler.push(`${k.s.key} steckt bei ${t.toFixed(1)} s in ${q.of}`);
    }
  }
  if (process.env.ZEIG) console.log(stats, fehler.length, fehler[0]);
  assert.deepEqual(fehler.slice(0, 3), []);
  assert.ok(Object.values(stats).filter((e) => e.fahrten).length === 6, 'jeder Zug nimmt sie mindestens einmal mit hinein');
});
