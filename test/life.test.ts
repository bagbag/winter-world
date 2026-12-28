import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/sim/world.ts';
import { floorAt, houses, inRect, roads } from '../src/world/layout.ts';
import { run, trace, watch, world } from './life-welt.ts';

test('Plätze liegen frei von Häusern und Straßen und nicht ineinander', () => {
  const all: { id: string; x: number; z: number }[] = [];
  for (const [id, r] of new World().people.visits.rooms) {
    if (typeof r.offer.room === 'number') continue;
    for (const { at: [x, z] } of r.offer.room) {
      assert.ok(Number.isFinite(floorAt(x, z)));
      // Häuser mit eigener Hülle sind offene Räume ihres Areals, darin sitzt man wirklich.
      for (const h of houses) assert.ok(h.shell || !inRect(h, x, z, 0.15), `${id} liegt in ${h.name}`);
      for (const e of roads) assert.ok(e.path.nearest(x, z).d > 2.5, `${id} liegt auf der Straße ${e.id}`);
      // Genau derselbe Punkt ist ein Stuhl für mehrere Tätigkeiten. Ob dort je zwei zugleich sind, prüft der Welttag.
      for (const o of all) {
        const d = Math.hypot(o.x - x, o.z - z);
        assert.ok(d < 0.001 || d > 0.599, `${id} und ${o.id} liegen ineinander`);
      }
      all.push({ id, x, z });
    }
  }
  assert.ok(all.length > 60);
});

test('zwei Welttage: niemand steckt fest, kein Platz bleibt belegt, die Orte haben Besuch', { timeout: 60_000 }, () => {
  const w = world(1, 5), look = watch(w), seen = new Set<string>(), V = w.people.visits;
  let sitting = 0, deer = 0;
  run(w, 48, () => {
    look();
    for (const [id, r] of V.rooms) if (r.seats.some((p) => p)) seen.add(id);
    if (w.people.list.some((p) => p.pose === 'sitz' && p.day)) sitting++;
    if (w.people.wild.guests) deer++;
  });
  for (const id of ['stadt/post-schule:schule', 'stadt/post-schule:schneeball', 'stadt/post-schule:post', 'stadt/altstadt:kirche', 'stadt/altstadt:gasthof', 'stadt/burgruine:feuer', 'stadt/westwald:krippe', 'stadt/westwald:ausfahrt', 'stadt/bergdorf:aussicht', 'stadt/weihnachtsmarkt:bummel'])
    assert.ok(seen.has(id), `${id} blieb leer`);
  assert.ok(sitting > 200, `nur ${sitting / 2} s sitzt jemand`);
  assert.ok(deer > 0, 'kein Reh an der Krippe');
  assert.ok(w.people.cableway.rides >= 20, `nur ${w.people.cableway.rides} Fahrgäste`);
  const c = w.people.meetings.count;
  assert.ok(c.gruß && c.schwatz && c.nachbarn && c.geleit, JSON.stringify(c));
});

test('gleicher Start ergibt den gleichen Tag', { timeout: 60_000 }, () => {
  const a = world(2, 9), b = world(2, 9);
  run(a, 12);
  run(b, 12);
  assert.equal(trace(a), trace(b));
});
