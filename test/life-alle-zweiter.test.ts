// Rechenzeit: 25 s
import { test } from 'node:test';
import { run, watch, world } from './life-welt.ts';

test('Zweiter Welttag mit allen Regionen: niemand steckt fest, kein Platz bleibt belegt', () => {
  const w = world(2, 5);
  run(w, 24, watch(w));
});
