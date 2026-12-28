// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run, trace, world } from './life-welt.ts';

test('gleicher Start ergibt den gleichen Tag', { timeout: 60_000 }, () => {
  const a = world(2, 9), b = world(2, 9);
  run(a, 12);
  run(b, 12);
  assert.equal(trace(a), trace(b));
});
