// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buch } from '../src/regions/buecherkuppen/aufklappbuch/zustand.ts';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';

const FALZ = 'Fliegerkind Falz';
function welt(stunde: number): World {
  const w = new World(network.lines[0]!.trains);
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = stunde;
  return w;
}

test('Nachmittags stehen alle Bilder zusammen, abends wird vorgelesen, um 22 Uhr schlafen die Kinder und Falz faltet noch', () => {
  const w = welt(13), { bilder } = buch(w), kinder = w.people.list.filter((p) => p.kind === 'kind' && p.circle.region === 'buecherkuppen' && p.name !== FALZ), falz = w.people.list.find((p) => p.name === FALZ)!;
  let zusammen = 0, überrascht = 0, gelauscht = 0;
  while (w.hour < 22.2) {
    w.step(1 / 30);
    if (w.hour < 18 && bilder.every((b) => b.auf)) zusammen += 1 / 30;
    if (buch(w).liest && bilder[2]!.auf) überrascht += 1 / 30;
    if (buch(w).liest) gelauscht = Math.max(gelauscht, w.people.visits.at('buecherkuppen/aufklappbuch:zuhören').filter((p) => p.pose === 'sitz').length);
  }
  assert.equal(kinder.length, 3);
  assert.ok(zusammen > 12, `nur ${zusammen.toFixed(1)} s zusammen`);
  assert.ok(überrascht > 10 && gelauscht >= 4, `${überrascht.toFixed(1)} s Drache, ${gelauscht} hören zu`);
  assert.deepEqual(kinder.filter((p) => !p.inside).map((p) => p.name), []);
  assert.ok(bilder.every((b) => !b.auf) && !buch(w).liest);
  while (w.hour < 22.6) w.step(1 / 30);
  assert.ok(falz.inside, 'Falz ist noch unterwegs');
});
