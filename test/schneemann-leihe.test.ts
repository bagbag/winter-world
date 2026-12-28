import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';
import { SNOWMAN } from '../src/world/layout.ts';
import { outfitOf } from '../src/view/folk/outfit.ts';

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

test('Wer aus dem Zug steigt, leiht dem Schneemann seinen echten Hut', () => {
  const w = world(7), rode = new Set<unknown>();
  const got = run(w, () => {
    for (const p of w.people.list) if (p.aboard) rode.add(p);
    return !!w.people.hat;
  }, 11);
  assert.ok(got, `bis ${w.hour.toFixed(1)} Uhr kein Hut`);
  const { p, day } = w.people.hat!;
  assert.equal(day, 2);
  assert.ok(rode.has(p), 'er kam mit dem Zug');
  assert.ok(near(p) < 5, 'er steht beim Schneemann');
  assert.ok(outfitOf(p.name, { coat: p.coat, hat: p.hat }).hat, 'er hat wirklich einen Hut');
});
