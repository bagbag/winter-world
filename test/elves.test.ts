import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from './elves-welt.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';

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

test('Belegschaft: Nach einem Sprung der Uhr sind gleich alle an ihrem Platz', { timeout: 60_000 }, () => {
  for (const [from, to] of [[20, 11], [3, 11], [23.5, 9]] as const) {
    const w = new World(), E = w.workshop.elves, here = () => E.filter((e) => e.ready).length;
    w.hour = from;
    run(w, 5);
    w.hour = to;
    run(w, 2);
    assert.ok(here() >= 6, `von ${from} auf ${to} Uhr: nur ${here()} am Platz`);
  }
  const w = new World(), E = w.workshop.elves;
  w.hour = 11;
  run(w, 5);
  w.hour = 2;
  run(w, 2);
  assert.ok(E.filter((e) => e.asleep).length >= 14, 'nachts gleich im Bett');
  // Die Gangart „eilt“ ist kein Sprung: Niemand darf versetzt werden.
  w.hour = 7;
  run(w, 2);
  w.dayRate = 6;
  let last = E.map((e) => [e.x, e.y, e.z] as const);
  run(w, 40, () => {
    E.forEach((e, i) => assert.ok(Math.hypot(e.x - last[i]![0], e.y - last[i]![1], e.z - last[i]![2]) < 20 * STEP, `${e.name} springt um ${w.hour.toFixed(2)} Uhr`));
    last = E.map((e) => [e.x, e.y, e.z] as const);
  });
});
