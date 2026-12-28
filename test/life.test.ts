// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
// Geprüft werden Orte der Stadt. Über die Leute aller Regionen wachen life-alle-*.test.ts.
import './nur-stadt.ts';
import { run, watch, world } from './life-welt.ts';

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
