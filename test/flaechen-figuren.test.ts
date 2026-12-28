// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Flaechen, liste } from './flaechen.ts';
import { AUGEN, bäume, figuren, himmel, mitgebracht, schauspiele, wichtel, zimmer } from './flaechen-figuren.ts';

for (const [name, draw, augen] of [
  ['Menschen und Tiere von nah', () => figuren(0), null],
  ['Menschen und Tiere aus mittlerer Entfernung', () => figuren(1), null],
  ['Wichtel', wichtel, null],
  ['was sie tragen, und Spielzeug', mitgebracht, null],
  ['Bäume von nah', () => bäume(0), null],
  ['Bäume aus mittlerer Entfernung', () => bäume(1), null],
  ['Zimmer', zimmer, AUGEN],
  ['Himmel', himmel, null],
  ['Schauspiele', schauspiele, null],
] as const) test(`${name}: keine zwei Flächen am selben Platz`, () => assert.equal(liste(new Flaechen(draw(), null, augen).suche()), ''));
