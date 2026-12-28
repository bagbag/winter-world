import assert from 'node:assert/strict';
import test from 'node:test';
import { HALLE } from '../src/regions/streichholzwald/kragenknopf/plan.ts';
import { STEP, World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import type { Subject } from '../src/view/camera/subjects.ts';
import { rigOf } from './camera-welt.ts';

/** Der Knopf über der Umladehalle: Halbmesser und Höhe */
const R = 6.4, ROOF = 4.5;

test('Umladehalle: Wer dort arbeitet, ist beim Begleiten unter dem Knopf zu sehen, nicht nur das Dach', () => {
  const w = new World(), set = citySetting({ world: w } as never, []), seats = [...w.people.visits.rooms.values()].filter((r) => r.offer.id.startsWith('streichholzwald/kragenknopf:')).flatMap((r) => (typeof r.offer.room === 'number' ? [] : r.offer.room.map((s) => [r.offer.id, s.at] as const)));
  assert.ok(seats.length > 1);
  for (const [id, [x, z]] of seats) for (const yaw of [0, 1.6, 3.1, 4.7]) {
    if (Math.hypot(x - HALLE[0], z - HALLE[2]) > R - 1) continue;
    const s: Subject = { key: 'x', known: true, wide: 0.3, tall: 0.6, at: (_t, o) => ((o.x = x), (o.y = 1.1), (o.z = z), true) };
    const r = rigOf([], set);
    r.jump({ x, z, yaw, dist: 60 }, true);
    r.follow(s, 16, 'Ziel', false);
    for (let i = 0; i < 240; i++) r.update(STEP, false);
    // Wo der Blick die Höhe des Knopfs kreuzt, muss er schon neben dem Knopf sein.
    const c = r.cam.position, k = (ROOF - 1.1) / (c.y - 1.1);
    assert.ok(c.y < ROOF || Math.hypot(x + (c.x - x) * k - HALLE[0], z + (c.z - z) * k - HALLE[2]) > R, `${id}, Blick aus ${yaw}: Kamera bei ${c.toArray().map((v) => v.toFixed(1))} sieht nur den Knopf`);
  }
});
