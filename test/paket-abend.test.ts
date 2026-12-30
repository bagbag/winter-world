// Rechenzeit: 30 s
import { test } from 'node:test';
import { prüfeReise } from './paketreise.ts';

test('Päckchenreise ist auch abends und bei ruhiger Bewegung eine ganze Reise', () => {
  prüfeReise(16, false, 1);
  for (const hoch of [false, true]) prüfeReise(12, true, 1, hoch);
});
