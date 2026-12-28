// Rechenzeit: 30 s
import { test } from 'node:test';
import { prüfeReise } from './paketreise.ts';

test('Päckchen sein ist auch abends und bei ruhiger Bewegung eine ganze Reise', () => {
  prüfeReise(17.4, false, 1);
  prüfeReise(12, true, 1);
});
