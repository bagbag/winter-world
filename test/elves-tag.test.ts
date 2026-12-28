// Rechenzeit: 25 s, simuliert ganze Tage
import { test } from 'node:test';
import { abstand } from './elves-welt.ts';

test('Wichtel stehen nie ineinander: ein ganzer Tag', { timeout: 120_000 }, (t) => abstand(t, ['tag']).then(() => undefined));
