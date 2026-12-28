import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP, World } from '../src/sim/world.ts';
import { legNo, topPose } from '../src/sim/workshop.ts';
import { run } from './workshop-welt.ts';

test('Eingriffe wirken sichtbar und vertragen Dauerklicken', () => {
  const w = new World();
  // Vormittags, damit die tägliche Kakaopause nicht dazwischenkommt
  w.hour = 9;
  const heard = new Set<string>();
  w.on((k) => heard.add(k));
  w.step(STEP);
  const f = w.workshop, ids = new Set(w.parcels.list.map((p) => p.id));
  assert.ok(f.lieblingsfarbe(0.9, 'pferd'));
  assert.ok(!f.lieblingsfarbe(0.1), 'ein offener Wunsch gilt');
  run(w, 3);
  const fresh = w.parcels.list.filter((p) => !ids.has(p.id));
  assert.deepEqual(fresh.map((p) => [p.kind, p.hue]), [['pferd', 0.9]]);
  assert.ok(f.dampfpfeife() && !f.dampfpfeife());
  run(w, 1.5);
  assert.ok(f.elves.some((e) => e.act === 'jubel'));
  run(w, 4);
  assert.ok(f.dampfpfeife(), 'danach wieder bereit');
  assert.ok(f.kreiselAnstossen() && !f.kreiselAnstossen() && !f.ueberraschungspaket());
  let far = 0;
  let prev = topPose(f).pos;
  run(w, 19, () => {
    const q = topPose(f).pos;
    assert.ok(Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]) < 0.35, `Kreisel springt bei ${f.topRun}`);
    prev = q;
    far = Math.max(far, Math.abs(q[0] - -77.4));
  });
  assert.ok(far > 10 && f.topRun < 0);
  assert.ok(f.ueberraschungspaket());
  run(w, 17);
  assert.ok(f.surprise < 0 && Math.abs(f.apprentice.y - -5.1) < 0.01);
  assert.ok(f.kakaopause());
  const u = w.parcels.list.map((p) => p.u);
  run(w, 2);
  assert.ok(f.elves.some((e) => e.act === 'trinkt') && u.length > 0);
  for (const k of ['dampfpfeife', 'kreisel', 'überraschung', 'kakao']) assert.ok(heard.has(k), k);
});

test('Rohstoffe: Auffüllen zählt, Mangel sieht man am Päckchen', { timeout: 60_000 }, () => {
  const w = new World();
  w.step(STEP);
  const L = w.workshop.lager;
  for (const s of Object.values(L)) {
    s.selbst = false;
    s.menge = 0;
  }
  const start = new Set(w.parcels.list.filter((p) => p.state !== 'werk' || p.leg >= legNo('a3')).map((p) => p.id));
  let plain = 0;
  run(w, 200, () => {
    plain = w.parcels.list.filter((p) => !start.has(p.id) && p.state !== 'werk' && !p.paper && !p.ribbon).length;
  });
  assert.ok(plain > 1, 'ohne Papier und Band geht es mit Zeitung und Schnur weiter');
  assert.equal(w.workshop.auffuellen('papier', 5), 5);
  assert.equal(w.workshop.auffuellen('papier', 50), L.papier.max - 5);
  assert.equal(w.workshop.auffuellen('band', -3), 0);
});
