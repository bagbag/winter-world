import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { pose } from '../src/core/path.ts';
import { STEP } from '../src/sim/world.ts';
import { runTo, settled } from './market-welt.ts';

test('Stromausfall: Karussell hält mit Kindern an, die Kerzen gehen weg, danach läuft alles weiter', () => {
  const w = settled(), m = w.market;
  runTo(w, 16.5);
  while (!(m.carousel.phase === 'fahrt' && m.carousel.v > 0.5)) w.step(STEP);
  const sold = m.booths[2]!.sold, rides = m.carousel.rides;
  w.power.blackout();
  for (let t = 0; t < 12; t += STEP) w.step(STEP);
  assert.equal(m.carousel.v, 0);
  for (let t = 0; t < 45 && w.power.level[2]! < 0.4; t += STEP) w.step(STEP);
  for (let t = 0; t < 60; t += STEP) w.step(STEP);
  assert.ok(m.booths[2]!.sold > sold, 'Kerzen verkauft');
  while (w.power.out) w.step(STEP);
  for (let t = 0; t < 60; t += STEP) w.step(STEP);
  assert.ok(m.carousel.rides > rides, 'fährt wieder');
});

test('Schlitten kommt keinem Auto in die Quere', { timeout: 300_000 }, () => {
  const w = settled(), o = pose();
  runTo(w, 9);
  runTo(w, 21, () => {
    const s = w.market.sled;
    if (!s.visible) return;
    for (const c of w.traffic.cars) {
      w.traffic.pose(c, o);
      const dx = s.x - o.x, dz = s.z - o.z, u = Math.abs(dx * o.dx + dz * o.dz), v = Math.abs(-dx * o.dz + dz * o.dx);
      assert.ok(u > c.len / 2 + 0.2 || v > 1, `${w.hour.toFixed(2)}: ${c.name} überfährt den Schlitten bei ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
    }
  });
});
