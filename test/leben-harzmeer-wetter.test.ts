// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { own, until, unterwegs, who, world } from './leben-harzmeer-welt.ts';

// Erst die Region eintragen, dann entsteht die Welt.
const { quarterOf } = await import('../src/world/layout.ts');
const { craneRuns } = await import('../src/regions/harzmeer/hafen/dienst.ts');

test('Harzmeer: Bei Nebel singt Swantje, bei Sturm ist der Kai leer, nur das Boot fährt seinen Umlauf zu Ende, und Poller bringt nachts den Strom zurück', () => {
  const w = world(), q = quarterOf('harzmeer');
  w.weather.auto = false;
  w.hour = 8;
  w.weather.set('nebel', 999);
  let sung = false;
  until(w, w.day, 10, () => (sung ||= who(w, 'Swantje').pose === 'singt'));
  assert.ok(sung);
  w.weather.set('sturm', 999);
  until(w, w.day, 12.2);
  assert.deepEqual(own(w).filter((p) => p.visible && !p.name.endsWith('Sprotte') && !unterwegs(w, p)).map((p) => p.name), []);
  assert.ok(!craneRuns(w));
  w.weather.set('klar', 9999);
  assert.ok(!craneRuns(w), 'Nach dem Sturm wartet der Kran auf seine Führerin');
  until(w, w.day, 16, () => assert.ok(!craneRuns(w) || who(w, 'Kranich').pose === 'sitz'));
  assert.ok(craneRuns(w), 'Nachmittags läuft er wieder');
  w.hour = 1;
  until(w, w.day, 1.2);
  assert.ok(w.power.blackout());
  until(w, w.day, 1.5);
  assert.ok(w.power.failed[q]);
  until(w, w.day, 4);
  assert.ok(!w.power.failed[q]);
  assert.ok(!who(w, 'Quast').inside, 'Quast wacht, während der Hafen dunkel war');
});
