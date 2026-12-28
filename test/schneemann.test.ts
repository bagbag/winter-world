import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { SNOWMAN, doorNode, poi } from '../src/world/layout.ts';

const world = (from: number): World => {
  const w = new World(network.lines[0]!.trains);
  w.day = 2;
  w.hour = from;
  return w;
};
const run = (w: World, done: () => boolean, hours: number): boolean => {
  for (let i = 0; i < hours * 27.5 * 4 && !done(); i++) w.step(0.25);
  return done();
};
const near = (p: { x: number; z: number }): number => Math.hypot(p.x - SNOWMAN[0], p.z - SNOWMAN[1]);
/** Ein geladener Stand: Seit gestern trägt der Schneemann den Hut von jemandem, der in der Nähe wohnt. */
const lent = (hour = 17.5): World => {
  const w = world(12), P = w.people, way = (p: Person): number => P.distance(doorNode[p.home!.id]!, poi.schneemann!);
  const who = P.list.filter((p) => p.day?.call && p.home && p.kind !== 'kind' && !p.day.steps.some((s) => s.text.includes('Laternen'))).sort((a, b) => way(a) - way(b))[0]!.name;
  restore(w, read(JSON.parse(JSON.stringify({ ...snapshot(w), day: 3, hour, hat: { who, day: 2 } })))!);
  return w;
};

test('Am nächsten Tag holt der Besitzer den Hut selbst ab, auch nach dem Laden', () => {
  const w = lent(), p = w.people.hat!.p;
  assert.ok(run(w, () => !w.people.hat, 2.6), 'der Hut ist noch oben');
  assert.ok(near(p) < 5, 'nur wer davorsteht, bekommt ihn wieder');
});

test('Im Sturm bleibt der Hut oben', () => {
  const w = lent();
  assert.ok(!run(w, () => (w.weather.kind = 'sturm') && !w.people.hat, 2.6));
});

test('Ein Zeitsprung verliert keinen Hut und verdoppelt keinen', () => {
  const w = lent();
  assert.ok(run(w, () => w.people.hat?.down != null, 2.6));
  w.hour = 12;
  run(w, () => false, 0.2);
  assert.equal(w.people.hat, null, 'er war schon in der Luft und ist bei seinem Besitzer');
  const v = lent(), who = v.people.hat!.p;
  v.hour = 9;
  run(v, () => false, 0.2);
  assert.equal(v.people.hat?.p, who, 'vor dem Abholen bleibt er oben');
});

test('Alte und kaputte Stände laden ohne Hut', () => {
  for (const hat of [undefined, 7, { who: 'Niemand', day: 2 }, { who: 'Carla Ofner', day: 'gestern' }, { who: 'Herr Eilig', day: 2 }]) {
    const w = world(12);
    restore(w, read({ ...snapshot(w), hat })!);
    assert.equal(w.people.hat, null);
  }
});
