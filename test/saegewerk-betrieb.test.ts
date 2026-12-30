// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { besetzt } from '../src/regions/streichholzwald/ablauf.ts';
import { sägt } from '../src/regions/streichholzwald/saegewerk/life.ts';
import { altholz } from '../src/sim/altholz.ts';
import { trupps } from '../src/sim/holztausch.ts';
import { ersatz, zündeAlle } from '../src/sim/streichholz.ts';
import { World } from '../src/sim/world.ts';

test('Sägewerk: Auch nach „Alle Streichhölzer an!“ läuft die Säge an jedem Tag, jemand steht am Hebel, und am Ende fehlt kein Holz', { timeout: 120_000 }, () => {
  const w = new World();
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = 21.3;
  for (let k = 0; k < 40; k++) w.step(1 / 20);
  assert.ok(zündeAlle(w));
  const erster = w.day + 1;
  let offen = false;
  for (let tag = 0; tag < 5; tag++) {
    let tags = 0, an = 0, amHebel = 0;
    while (w.day < erster + tag || w.hour < 21) {
      w.step(1 / 20);
      if (w.day < erster + tag || w.hour < 7 || w.hour > 16) continue;
      tags++;
      if (sägt(w)) an++;
      if (besetzt(w, 'streichholzwald/saegewerk:pult').length) amHebel++;
    }
    offen ||= [...ersatz(w)].length > 100;
    assert.ok(an > tags * 0.98 && amHebel > tags * 0.98, `Tag ${tag + 1}: Die Säge lief ${Math.round((100 * an) / tags)} % des Tages`);
  }
  assert.ok(offen, 'es gab gar nichts zu ersetzen');
  assert.equal([...ersatz(w)].length + trupps(w).length, 0);
  assert.equal(altholz(w).haufen.length, 0);
});
