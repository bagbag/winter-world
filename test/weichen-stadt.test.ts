// Rechenzeit: 25 s
import { test } from 'node:test';
import { weichen } from './weichen-lauf.ts';

test('keine Weiche bewegt sich unter einem Zug oder liegt falsch, Züge fahren immer durch die Stadt', () => weichen('stadt'));
