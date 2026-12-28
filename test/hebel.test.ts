// Rechenzeit: 20 s, Volta fährt alle fünf Häuschen ab
import './nur-stadt.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { STEP, World } from '../src/sim/world.ts';
import { trafos } from '../src/world/layout.ts';

test('Volta zieht an jedem Trafohäuschen den Hebel: Das Licht kommt erst durch ihren Zug, und danach dreht sie sich um', () => {
  const w = new World(), v = w.people.volta, fixed: number[] = [];
  w.weather.auto = w.events.auto = false;
  w.weather.set('klar', 1e9);
  assert.ok(w.power.blackout());
  let since = 0, turned = 0;
  w.on((kind, q) => {
    if (kind !== 'strom') return;
    const t = trafos.find((k) => k.q === q);
    if (!t) return;
    fixed.push(t.q);
    assert.equal(v.pose, 'hebel');
    assert.ok(since > 0.9 && since < 1.2, `zieht nach ${since} s`);
    assert.ok(Math.hypot(v.x - t.x, v.z - t.z) < 1.7, 'steht direkt davor');
    assert.ok(w.power.level[t.q]! < 0.05, 'vorher ist es dunkel');
  });
  for (let i = 0; i < 400 / STEP && fixed.length < trafos.length; i++) {
    const before = v.pose;
    w.step(STEP);
    since = v.pose === 'hebel' ? since + STEP : 0;
    if (before === 'hebel' && v.pose === 'steh' && trafos.some((t) => Math.cos(v.heading - t.ry) > 0.95 && Math.hypot(v.x - t.x, v.z - t.z) < 1.7)) turned++;
  }
  assert.deepEqual(fixed.sort(), trafos.map((t) => t.q).sort());
  assert.ok(turned >= trafos.length - 1);
});
