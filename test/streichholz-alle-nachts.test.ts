// Rechenzeit: 20 s
import { test } from 'node:test';
import { brenntGanz } from './streichholz-welt.ts';

test('Alle auf einmal in der Nacht: Es kommen höchstens zwanzig, und am Ende ist jedes versorgt', () => brenntGanz(3));
