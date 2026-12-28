// Rechenzeit: 25 s, simuliert ganze Tage
import { test } from 'node:test';
import { abstand } from './elves-welt.ts';

test('Wichtel stehen nie ineinander: Zeitsprünge auf 3, 7 und 11 Uhr', { concurrency: true, timeout: 120_000 }, (t) => abstand(t, ['3', '7', '11']).then(() => undefined));
