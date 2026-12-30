// Rechenzeit: 30 s
import { test } from 'node:test';
import { paare } from './zugleich-paare.ts';

test('Jedes Paar geht zugleich, wenn es keinen Grund dagegen gibt, und nichts Laufendes verschwindet, Teil 3 von 5', () => paare(2, 5));
