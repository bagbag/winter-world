// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { NAME } from '../src/regions/streichholzwald/feuerwache/life.ts';
import { einsatz } from '../src/sim/loeschke.ts';
import { alle, brände, lage, zündeAlle } from '../src/sim/streichholz.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { hölzer } from '../src/world/wald.ts';

const spiel = (stunde: number) => {
  const w = new World(network.lines[0]!.trains), shown = new Shown(w), spot = { x: 384, y: -4, z: 33 };
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  w.hour = stunde;
  const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: citySetting(shown).view });
  const run = (sek: number, bis = (): boolean => false): number => { let t = 0; for (; t < sek && !bis(); t += 1 / 15) w.step(1 / 15), port.tick(); return t; };
  run(3);
  const nah = hölzer().map((h, i) => [i, Math.hypot(h.x + 270, h.z + 14), h] as const).filter(([, , h]) => !h.mütze).sort((a, b) => a[1] - b[1]).map(([i]) => i);
  return { w, port, run, nah, l: w.people.list.find((p) => p.name === NAME)!, tipp: (i: number) => port.ask({ kind: 'baum', at: hölzer()[i]! }) };
};

test('Erster Tipp raucht, zweiter glüht, dritter brennt, und ohne weiteren Tipp kühlt es ab', () => {
  const { w, run, nah: [a, b], tipp } = spiel(11);
  assert.ok(tipp(a!).ok);
  assert.equal(lage(w, a!).stufe, 1);
  run(12);
  assert.equal(lage(w, a!).stufe, 0);
  tipp(b!), run(1), tipp(b!);
  assert.equal(lage(w, b!).stufe, 2);
  run(1), tipp(b!);
  assert.equal(lage(w, b!).stufe, 3);
});

test('Löschke löscht eins nach dem anderen, setzt Mützen auf und macht dann genau da weiter, wo er war', () => {
  for (const stunde of [11, 2]) {
    const { w, run, nah: n, l, tipp } = spiel(stunde), an = [n[0]!, n[30]!, n[90]!, n[200]!, n[3]!, n[340]!], aus: number[] = [];
    let vorher = { x: l.x, z: l.z }, nachher = vorher, nah: number = 0;
    for (const i of an) for (let n = 0; n < 3; n++) tipp(i), run(0.2, () => { if (!einsatz(w).size) vorher = { x: l.x, z: l.z }; return false; });
    run(300, () => {
      for (const i of an) if (!lage(w, i).stufe && !aus.includes(i)) aus.push(i), nah += Number(Math.hypot(hölzer()[i]!.x - l.x, hölzer()[i]!.z - l.z) < 4);
      if (einsatz(w).size) nachher = { x: l.x, z: l.z };
      return aus.length === an.length && !einsatz(w).size;
    });
    assert.ok(nah >= 4, `nur ${nah} aus der Nähe`);
    assert.ok(Math.hypot(l.x - vorher.x, l.z - vorher.z) < 1.5 && Math.hypot(nachher.x - l.x, nachher.z - l.z) < 1.5);
    assert.deepEqual(aus, an, 'in der Reihenfolge des Anzündens');
    for (const i of an) assert.ok(lage(w, i).mütze !== null, 'jedes trägt eine Mütze');
    assert.equal(tipp(an[0]!).ok, true);
    assert.equal(lage(w, an[0]!).stufe, 0);
    assert.equal(l.hold === 'eimer' && stunde === 2, false);
    assert.equal(l.inside, stunde === 2);
  }
});

test('Ein vierter Tipp löscht mit einem Schneeball, und nichts springt über', () => {
  const { w, run, nah: [a], tipp } = spiel(11);
  for (let n = 0; n < 4; n++) tipp(a!), run(0.1);
  assert.equal([...brände(w)].length, 1);
  run(1);
  assert.equal(lage(w, a!).stufe, 0);
});

test('Alle auf einmal: Nach anderthalb Minuten ist jedes aus und trägt eine Mütze', () => {
  const { w, run, l } = spiel(17);
  assert.ok(zündeAlle(w));
  run(16);
  const an = hölzer().filter((h, i) => !h.mütze && lage(w, i).stufe === 3).length;
  assert.equal(an, hölzer().filter((h) => !h.mütze).length);
  run(6);
  assert.ok(einsatz(w).size > 3);
  run(70, () => alle(w) < 0);
  assert.equal(hölzer().filter((h, i) => !h.mütze && (lage(w, i).stufe || lage(w, i).mütze === null)).length, 0);
  run(90, () => !einsatz(w).size);
  assert.equal(einsatz(w).size, 0);
  assert.ok(l.visible || l.inside);
});

test('Alle auf einmal, während Löschke schon löscht: Er erschrickt und läutet trotzdem', () => {
  const { w, run, nah, l, tipp } = spiel(17);
  for (let n = 0; n < 3; n++) tipp(nah[60]!), run(0.2);
  run(3);
  assert.ok(einsatz(w).get(l));
  zündeAlle(w);
  run(20, () => einsatz(w).get(l)?.phase === 'läutet');
  assert.equal(einsatz(w).get(l)?.phase, 'läutet');
});
