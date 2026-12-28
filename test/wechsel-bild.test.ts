import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eye, rund } from './wechsel-ansicht.ts';
import { eigene, fremde } from './wechsel-welt.ts';

const { Rolling } = await import('../src/view/rolling/fleet.ts');
const { FolkView } = await import('../src/view/folk/folk.ts');
const own = eigene().finish(), film = fremde().finish();

test('Züge und Autos stehen nach einem Wechsel, wo sie in der neuen Welt sind', () => {
  const a = new Rolling(own), b = new Rolling(film), at = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  const bild = (r: InstanceType<typeof Rolling>): unknown => [r.lamps.map((l) => rund([l.x, l.z, l.r, l.power])), ...[...film.rail.trains.map((t) => t.name), ...film.ring.line.vehicles.map((v) => v.id)].map((id) => { const e = r.eye(id, { ...at }); return e && rund([e.x, e.y, e.z, e.heading]); })];
  a.update(own, 1 / 60, eye);
  const mittag = bild(a);
  a.update(film, 1 / 60, eye);
  b.update(film, 1 / 60, eye);
  assert.deepEqual(bild(a), bild(b));
  assert.notDeepEqual(bild(a), mittag);
  a.update(own, 1 / 60, eye);
  assert.deepEqual(bild(a), mittag);
});

test('Figuren gehen mit in die andere Welt, statt neu dazuzukommen', () => {
  const v = new FolkView(), blick = { camera: eye, height: 800 };
  const zahl = (): number => (v as unknown as { tracks: Map<object, unknown> }).tracks.size;
  own.people.list.forEach((p, i) => {
    const q = film.people.list[i]!;
    assert.deepEqual([q.name, q.coat, q.hat, q.kind, q.size, q.id, !!q.pet], [p.name, p.coat, p.hat, p.kind, p.size, i, !!p.pet]);
  });
  // Alle zeigen, damit jeder eine Figur hat.
  for (const w of [own, film]) for (const p of w.people.list) p.alpha = 1;
  v.update(own, [], () => 0, blick);
  const n = zahl();
  assert.ok(n >= own.people.list.length);
  for (const w of [film, own, film]) v.update(w, [], () => 0, blick);
  assert.equal(zahl(), n);
});
