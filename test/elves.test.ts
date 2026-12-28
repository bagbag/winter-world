import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from './elves-welt.ts';
import { DAY_SECONDS, World } from '../src/sim/world.ts';

test('Belegschaft: nachts im Bett, tagsüber an der Arbeit', { timeout: 120_000 }, () => {
  const w = new World();
  let bed = 0;
  const posts = new Set<string | null>();
  const met = new Set<string>();
  run(w, DAY_SECONDS * 2, () => {
    const E = w.workshop.elves;
    if (w.hour > 1 && w.hour < 4) bed = Math.max(bed, E.filter((e) => e.asleep && e.bed >= 0).length);
    if (w.hour > 9 && w.hour < 11) for (const e of E) if (e.ready) posts.add(e.post);
    for (const e of E) if (e.ready) met.add(e.name);
    const up = E.filter((e) => e.pose === 'klettert' && Math.abs(e.x + 85.8) < 0.1);
    assert.ok(up.length <= 1, 'nur einer auf der Leiter');
  });
  assert.equal(bed, 14, 'alle 14 Betten der Schichten belegt');
  assert.equal(posts.size, 7, 'alle sieben Plätze besetzt');
  assert.equal(met.size, 14, 'beide Schichten arbeiten');
});
