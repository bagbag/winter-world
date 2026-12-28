import assert from 'node:assert/strict';
import { test } from 'node:test';
import { platscher } from '../src/regions/harzmeer/platsch.ts';
import { stand } from '../src/regions/harzmeer/fahrplan.ts';
import { wal } from '../src/regions/harzmeer/wal.ts';
import { World } from '../src/sim/world.ts';
import { imMeer, platschen } from '../src/regions/harzmeer/platsch.ts';
import { floorAt } from '../src/world/layout.ts';

const spot = (x: number, z: number, y = -7.2) => ({ x, y, z });

test('Nur offenes Wasser platscht: nicht der Kai, nicht die Insel, nicht der Schnee', () => {
  for (const [x, z] of [[60, 112], [-100, 120], [60, 225]] as const) assert.ok(imMeer(spot(x, z)), `${x}/${z}`);
  for (const [x, z] of [[0, 82], [122, 196], [58, 203], [0, 0]] as const) assert.ok(!imMeer(spot(x, z, floorAt(x, z))), `${x}/${z}`);
});

test('Der Fisch springt nur in tiefem, freiem Wasser, jeder vierte fängt den Ball, und viele Tipps häufen nichts an', () => {
  const w = new World();
  w.hour = 11;
  let sprünge = 0, fänge = 0;
  for (let i = 0; i < 160; i++) {
    const x = -120 + ((i * 37) % 300), z = 80 + ((i * 53) % 150);
    if (!imMeer(spot(x, z))) continue;
    platschen(w, spot(x, z, -6), w.time);
    const s = platscher(w).at(-1)!.sprung;
    if (s) {
      sprünge++;
      if (s.fängt) fänge++;
      const f = stand(w.hour);
      for (const [a, b] of [s.von, s.nach]) assert.ok(floorAt(a, b) < -6.8 && Math.hypot(a - f.x, b - f.z) > 5, `${a}/${b}`);
    }
    for (let k = 0; k < 12; k++) w.step(1 / 30);
    assert.ok(platscher(w).length < 20);
  }
  assert.ok(sprünge > 30 && fänge > 4 && fänge < sprünge / 2, `${sprünge}/${fänge}`);
});

test('Der Wal ist nie zugleich im Meer und im See, und unter der Brücke passt er zwischen die Beine', () => {
  const w = new World();
  let da = 0;
  for (let h = 0; h < 24; h += 0.01) {
    w.hour = h;
    const q = wal(h);
    if (!q) continue;
    da++;
    assert.equal(w.events.deep, 0, `${h}`);
    if (Math.abs(q.z - 150) < 4) assert.ok(Math.abs(((q.x % 20) + 20) % 20 - 10) > 6.5, `${h}: ${q.x}`);
    assert.ok(floorAt(q.x, q.z) < -6.8, `${q.x}/${q.z}`);
  }
  assert.ok(da > 200);
});
