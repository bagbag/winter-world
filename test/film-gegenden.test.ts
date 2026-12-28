// Rechenzeit: 25 s, simuliert und filmt lange
import { test } from 'node:test';
import { halves, play } from './film-gegenden-welt.ts';

test(`Film: Jede Einstellung kommt vor, endet, bleibt in ihrer Gegend und steckt nirgends drin: ${halves[1].join(', ')}`, () => play(halves[1]));
