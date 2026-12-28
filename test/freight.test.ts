import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { GOODS } from '../src/sim/freight.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';
import { CONSISTS } from '../src/view/rolling/fleet.ts';

const { trains } = network.lines[0]!;

test('Der Lange Samstag lädt jede Ware an ihrem Ort und setzt sie am Kragenknopf ab, der Päckchenzug nimmt sie mit', () => {
  assert.deepEqual(GOODS.map((g) => `${g.good}wagen`), CONSISTS['langer-samstag'].slice(1).map((c) => c[2]), 'Wagen und Waren in derselben Reihe');
  const w = new World(trains), { line, freight: f } = w.ring, samstag = line.vehicles.find((v) => v.id === 'fahrzeug:samstag')!, päckchen = w.rail.trains.find((t) => t.kind === 'güter')!;
  const low = f.pile.map(() => 1), high = f.pile.map(() => 0), loaded = new Set<string>();
  const DT = 1 / 20;
  // Drei Runden; gemessen wird ab der zweiten, wenn der Anfangsbestand keine Rolle mehr spielt.
  for (let t = 0; t < 1900; t += DT) {
    const wagon = [...f.wagon], pile = [...f.pile];
    w.time += DT;
    w.rail.step(DT);
    w.ring.step(DT, w.rail.collecting);
    const place = samstag.state === 'hält' ? line.stopOf(samstag)!.place : '';
    GOODS.forEach(({ good, from }, i) => {
      const inn = f.wagon[i]! - wagon[i]!, up = f.pile[i]! - pile[i]!;
      if (inn > 0) loaded.add(`${good} ${place}`), assert.equal(place, from);
      if (inn < 0 || up > 0) assert.equal(place, 'ort:kragenknopf');
      if (up < 0) assert.equal(päckchen.stop, 'kragenknopf');
      assert.ok(Math.abs(inn) < 0.02 && Math.abs(up) < 0.02 && f.wagon[i]! >= 0 && f.pile[i]! >= 0 && f.wagon[i]! <= 1 && f.pile[i]! <= 1, `${good} springt nicht`);
      if (t > 620) low[i] = Math.min(low[i]!, f.pile[i]!), high[i] = Math.max(high[i]!, f.pile[i]!);
    });
  }
  assert.equal(loaded.size, GOODS.length, [...loaded].join(', '));
  GOODS.forEach(({ good }, i) => assert.ok(high[i]! - low[i]! > 0.4, `${good}: Stapel zwischen ${low[i]!.toFixed(2)} und ${high[i]!.toFixed(2)}`));
});

test('Wagen und Stapel überstehen das Neuladen, ein kaputter Stand ändert nichts', () => {
  const w = new World(trains), start = w.ring.freight.save(), was = { wagon: [0, 0.2, 0.4, 0.6, 1], pile: [1, 0.8, 0.6, 0.4, 0.1] };
  w.ring.freight.load(was);
  const load = (freight: unknown) => {
    const s = read(JSON.parse(JSON.stringify({ ...snapshot(w), freight }))), fresh = new World(trains);
    assert.ok(s);
    restore(fresh, s);
    return fresh.ring.freight.save();
  };
  assert.deepEqual(load(w.ring.freight.save()), was);
  for (const bad of [undefined, null, 'x', {}, { wagon: [1] }, { ...was, pile: [1, 1, 1, 1, 2] }, { ...was, wagon: ['a', 0, 0, 0, 0] }]) assert.deepEqual(load(bad), start);
});
