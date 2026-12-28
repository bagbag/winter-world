import { test } from 'node:test';
import { play } from './film-gegenden-welt.ts';

test('Film: Jede Einstellung kommt vor, endet, bleibt in ihrer Gegend und steckt nirgends drin: harzmeer', () => play(['harzmeer']));
