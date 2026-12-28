// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bibliothek } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { druckerei } from '../src/regions/buecherkuppen/druckerei/zustand.ts';
import { muehle } from '../src/regions/buecherkuppen/papiermuehle/zustand.ts';
import { quarterOf } from '../src/world/compose.ts';
import { P, eigene, lauf, welt } from './leben-buecherkuppen-welt.ts';

test('Ein Zeitsprung lässt nichts in der Hand, in der Luft oder am Laufen', () => {
  const w = welt(10.3);
  w.hour = 23;
  lauf(w, 23.3);
  assert.ok(eigene(w).every((p) => p.inside && !p.hold && !p.lift && p.mood === 'ruhig'));
  assert.deepEqual([bibliothek(w).schaukel, muehle(w).druck, muehle(w).last, muehle(w).bogen % 1, druckerei(w).arbeiten], [null, 0, null, 0, 0]);
});

test('Fällt nachts der Strom aus, steht der Setzer auf und dreht die Sicherung ein', () => {
  const w = welt(20), q = quarterOf('buecherkuppen');
  w.power.blackout();
  // Die Regionen fallen nacheinander aus, die letzte nach gut vier Sekunden.
  lauf(w, 20.22);
  assert.ok(w.power.failed[q]);
  lauf(w, 23.5);
  assert.ok(!w.power.failed[q]);
});

test('Vor dem Buchtunnel winkt man, solange ein Zug hindurchfährt, und danach nicht mehr', () => {
  const w = welt(12, true), da = `${P}:zugfenster` as const, gesehen = new Set<string>(), p = w.people.list.find((q) => q.name === 'Verladerin Palette')!, line = w.ring.line, wagen = { x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 };
  const abstand = (): number => Math.min(...line.vehicles.flatMap((v) => v.cars.map((_, i) => (line.carPose(v, i, wagen), Math.hypot(wagen.x + 165, wagen.z + 154.7)))));
  // Sie wartet nur eine Weile. Darum beginnt es, wenn ein Zug auf den Tunnel zufährt, gleich nach welchem Fahrplan.
  for (let vorher = 0, d = abstand(), i = 0; !(d < 70 && d > 40 && d < vorher) && i < 600 * 30; i++) {
    w.ring.step(1 / 30, false);
    [vorher, d] = [d, abstand()];
  }
  w.people.settle(p, [{ hour: 0, text: 'sieht nach dem Zug', visit: da }]);
  // Der Zeitsprung stellt sie gleich vor die Bögen.
  w.hour = 13;
  lauf(w, 17, () => {
    if (!w.people.visits.at(da).includes(p) || p.pose === 'geh' || p.greet > 0 || p.scene) return;
    const nah = abstand() < 12;
    if (nah && p.pose === 'wink') gesehen.add('winkt');
    if (nah && p.pose === 'schau') gesehen.add('verpasst');
    if (!nah && p.pose === 'schau') gesehen.add('wartet');
  });
  assert.deepEqual([...gesehen].sort(), ['wartet', 'winkt']);
});
