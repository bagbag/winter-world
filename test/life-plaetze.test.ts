import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/sim/world.ts';
import { floorAt, houses, inRect, roads } from '../src/world/layout.ts';

test('Plätze liegen frei von Häusern und Straßen und nicht ineinander', () => {
  const all: { id: string; x: number; z: number }[] = [];
  for (const [id, r] of new World().people.visits.rooms) {
    if (typeof r.offer.room === 'number') continue;
    for (const { at: [x, z] } of r.offer.room) {
      assert.ok(Number.isFinite(floorAt(x, z)));
      // Häuser mit eigener Hülle sind offene Räume ihres Areals, darin sitzt man wirklich.
      for (const h of houses) assert.ok(h.shell || !inRect(h, x, z, 0.15), `${id} liegt in ${h.name}`);
      for (const e of roads) assert.ok(e.path.nearest(x, z).d > 2.5, `${id} liegt auf der Straße ${e.id}`);
      // Genau derselbe Punkt ist ein Stuhl für mehrere Tätigkeiten. Ob dort je zwei zugleich sind, prüft der Welttag.
      for (const o of all) {
        const d = Math.hypot(o.x - x, o.z - z);
        assert.ok(d < 0.001 || d > 0.599, `${id} und ${o.id} liegen ineinander`);
      }
      all.push({ id, x, z });
    }
  }
  assert.ok(all.length > 60);
});
