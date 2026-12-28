// Rechenzeit: 30 s
import { test } from 'node:test';
import { prüfeReise } from './paketreise.ts';

test('Päckchen sein ist eine Reise vom Brief bis zur Tür, morgens auch zweimal hintereinander', () => {
  prüfeReise(9, false, 2);
});
