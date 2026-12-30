// Rechenzeit: 30 s
import { test } from 'node:test';
import { paare } from './zugleich-paare.ts';

test('Jedes Paar geht zugleich, wenn es keinen Grund dagegen gibt, und nichts Laufendes verschwindet, Teil 4 von 5', () => paare(3, 5));
