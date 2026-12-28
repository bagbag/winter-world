import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { FERNLEITUNG } from '../src/regions/klemmenau/umspannwerk/lage.ts';
import { hakenVon } from '../src/regions/klemmenau/umspannwerk/leitung.ts';
import { BIRDS, TWIST, type Bird, type Flock } from '../src/sim/flock.ts';
import { World } from '../src/sim/world.ts';
import { heightAt } from '../src/world/layout.ts';

const world = (hour: number): World => {
  const w = new World(network.lines[0]!.trains);
  w.day = 2;
  w.hour = hour;
  w.weather.auto = false;
  w.step(0.1);
  return w;
};
const run = (w: World, done: () => boolean, sec: number): boolean => {
  for (let i = 0; i < sec * 10 && !done(); i++) w.step(0.1);
  return done();
};
const bird = (): Bird => ({ x: 0, y: 0, z: 0, heading: 0, flying: false, over: false, way: 0 });
const flying = (f: Flock): number => Array.from({ length: BIRDS }, (_, i) => f.at(i, bird())).filter((b) => b.flying).length;
/** Lässt den nächsten Zug abfahren, ohne Stunden darauf zu warten. */
const depart = (w: World): void => {
  w.rail.departures++;
  w.step(0.1);
};

test('Fährt ein Zug ab, fliegen sie in Wellen auf, der Verkehrte zuletzt, und alle kommen wieder', () => {
  const w = world(12), f = w.flock;
  assert.equal(flying(f), 0);
  assert.ok(f.at(TWIST, bird()).over, 'einer hängt verkehrt herum');
  const before: Bird[] = Array.from({ length: BIRDS }, (_, i) => f.at(i, bird()));
  depart(w);
  run(w, () => false, 2);
  const first = flying(f);
  assert.ok(first > 2 && first < 8, `nach 2 s fliegen ${first}`);
  run(w, () => false, 4);
  assert.ok(flying(f) > 12, 'die große Welle bis 6 s');
  assert.ok(!f.at(TWIST, bird()).flying, 'der Verkehrte hängt noch');
  let last = before.map((_, i) => f.at(i, bird())), fast = 0;
  assert.ok(run(w, () => {
    const now = last.map((_, i) => f.at(i, bird()));
    now.forEach((b, i) => {
      if (b.flying && b.way > 0.2 && b.way < 0.8) assert.ok(b.y - heightAt(b.x, b.z) > 5, 'hoch über Land und Meer');
    });
    fast = Math.max(fast, ...now.map((b, i) => Math.hypot(b.x - last[i]!.x, b.y - last[i]!.y, b.z - last[i]!.z)));
    last = now;
    return f.since === null;
  }, 60));
  assert.ok(fast < 2.6, `niemand springt, größter Schritt ${fast.toFixed(1)}`);
  assert.deepEqual(last.map((b) => [b.x, b.y, b.z]), before.map((b) => [b.x, b.y, b.z]), 'jeder sitzt wieder auf seinem Platz');
});

test('Zur Futterzeit geht es in den Garten und danach zurück', () => {
  const w = world(9);
  depart(w);
  assert.equal(w.flock.to, 'garten');
  assert.ok(run(w, () => w.flock.from === 'garten', 30));
  assert.ok(run(w, () => w.flock.from === 'bahnhof', 60));
});

test('Bei Stromausfall und Sturm bleiben alle sitzen', () => {
  const w = world(12);
  w.power.level[2] = 0;
  w.rail.departures++;
  w.flock.step(0.1);
  assert.equal(w.flock.since, null);
  const v = world(12);
  v.weather.kind = 'sturm';
  v.rail.departures++;
  v.flock.step(0.1);
  assert.equal(v.flock.since, null);
});

test('Nachts sitzen sie auf dem Draht vor Klemmenau, auch nach einem Zeitsprung', () => {
  const w = world(12);
  w.hour = 23;
  w.step(0.1);
  const [a, b] = [FERNLEITUNG[3]!, FERNLEITUNG[4]!].map((m) => hakenVon({ art: 'gross', x: m.x, y: heightAt(m.x, m.z), z: m.z, ry: m.ry }).sort((p, q) => q[2] - p[2])[0]!);
  const l = Math.hypot(b![0] - a![0], b![2] - a![2]);
  for (let i = 0; i < BIRDS; i++) {
    if (i === TWIST) continue;
    const o = w.flock.at(i, bird()), t = (o.x - a![0]) / (b![0] - a![0]), y = a![1] + (b![1] - a![1]) * t - (l / 18) * 4 * t * (1 - t);
    assert.ok(t > 0 && t < 1 && Math.abs(o.z - (a![2] + (b![2] - a![2]) * t)) < 0.1, `Vogel ${i} sitzt neben dem Draht`);
    assert.ok(Math.abs(o.y - y - 0.07) < 0.06, `Vogel ${i} sitzt ${(o.y - y).toFixed(2)} über dem Draht`);
  }
});
