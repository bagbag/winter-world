import assert from 'node:assert/strict';
import { test } from 'node:test';
import { haeuser } from '../src/regions/stadt/modellbauklub/welt.ts';
import { Geo } from '../src/view/geo.ts';
import { TOWN_X, TOWN_Z } from '../src/world/layout.ts';

test('Auf der Anlage im Modellbauklub steht nur, was auf ihr Platz hat', () => {
  const g = new Geo();
  haeuser(g);
  assert.ok(g.parts.length > 0);
  for (const { at } of g.parts) assert.ok(Math.abs(at.elements[12]!) <= TOWN_X && Math.abs(at.elements[14]!) <= TOWN_Z, `Haus bei ${at.elements[12]}/${at.elements[14]}`);
});
