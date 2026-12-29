// Rechenzeit: 5 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SimPort } from '../src/sim/port.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';

const w = new World(), shown = new Shown(w), set = citySetting(shown), nichts = (): void => {}, spot = { x: 384, y: -4, z: 33 };
const port = new SimPort(shown, { touch: nichts, puff: nichts }, { panel: spot, levers: Array(5).fill(spot), view: set.view });

test('Jede Stelle zum Antippen sieht man von irgendwo, wo auch die Kamera sein kann', () => {
  const zu: string[] = [];
  for (const t of port.atlas.things) for (const [i, at] of [t.at, ...(t.also ?? [])].entries()) {
    let frei = false;
    for (const weit of [5, 9, 16, 26]) for (const hoch of [0.02, 0.15, 0.35, 0.6, 0.95, 1.3]) for (let k = 0; k < 24 && !frei; k++) {
      const a = (k * Math.PI) / 12, x = at.x + Math.sin(a) * Math.cos(hoch) * weit, y = at.y + Math.sin(hoch) * weit, z = at.z + Math.cos(a) * Math.cos(hoch) * weit;
      frei = !set.sight.crowded(x, y, z, 0.3) && set.sight.clear(x, y, z, at.x, at.y, at.z, undefined, 0.985, true);
    }
    if (!frei) zu.push(`${t.id} Stelle ${i}: ${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)}`);
  }
  assert.deepEqual(zu, []);
});
