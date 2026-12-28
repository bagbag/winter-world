// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { halves, list, play, reel } from './film-gegenden-welt.ts';
import { Shown } from '../src/shown.ts';
import { plans } from '../src/regions/all-plans.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import type { RegionKey } from '../src/world/table/regions.ts';

const spot = { x: 0, y: 0, z: 0 };

test('Film: nur eingeschaltete Gegenden, jede mit Auftakt, Bildunterschriften nennen, was es gibt', () => {
  const w = new World(), port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array.from({ length: 5 }, () => spot), view: { min: 3, max: 166 } });
  assert.equal(new Set(list.map(({ s }) => s.id)).size, list.length, 'Namen doppelt');
  for (const k of Object.keys(reel) as RegionKey[]) {
    assert.ok(plans[k], `${k} ist nicht eingeschaltet`);
    const first = reel[k]!.filter((s) => s.auftakt);
    assert.ok(first.length && first.every((s) => s.want(w) > 0), `${k}: kein Auftakt, der immer geht`);
  }
  for (const { s } of list) if (s.about) assert.ok(port.spot(s.about), `${s.id}: ${s.about} gibt es nicht`);
});

test(`Film: Jede Einstellung kommt vor, endet, bleibt in ihrer Gegend und steckt nirgends drin: ${halves[0].join(', ')}`, () => play(halves[0]));
