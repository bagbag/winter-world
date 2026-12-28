// Rechenzeit: 25 s, simuliert ganze Tage
import { test } from 'node:test';
import { abstand } from './elves-welt.ts';

test('Wichtel stehen nie ineinander: Zeitsprünge auf 14, 19 und 23 Uhr', { concurrency: true, timeout: 120_000 }, (t) => abstand(t, ['14', '19', '23']).then(() => undefined));
