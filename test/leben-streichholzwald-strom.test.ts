// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/sim/world.ts';
import { quarterOf } from '../src/world/layout.ts';

/** Eigene Datei, weil ein Lauf höchstens zehn Sekunden rechnen darf. */
test('Fällt nachts der Strom aus, wird auch der Streichholzwald dunkel, und Löschke schaltet ihn wieder ein', () => {
  const w = new World(), q = quarterOf('streichholzwald'), löschke = w.people.list.find((p) => p.name === 'Brandwart Löschke')!;
  const until = (done: () => boolean) => {
    for (let i = 0; i < 1500 && !done(); i++) w.step(1 / 20);
    return done();
  };
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = 23;
  assert.ok(until(() => löschke.inside && !löschke.awake));
  assert.ok(w.power.blackout());
  assert.ok(until(() => w.power.level[q]! < 0.01), 'es wird dunkel');
  assert.ok(until(() => !w.power.failed[q]), 'er hat die Sicherung eingedreht');
  assert.ok(until(() => löschke.inside && !löschke.awake), 'danach schläft er weiter');
});
