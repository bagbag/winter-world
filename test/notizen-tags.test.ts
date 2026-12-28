// Rechenzeit: 25 s
import test from 'node:test';
import { hours } from './notizen-welt.ts';

test('9 bis 19 Uhr: Wer geht, tut noch nicht, was am Ziel wartet; wer schläft, tut nichts anderes; niemand sagt minutenlang dasselbe', () => hours(9, 10));
