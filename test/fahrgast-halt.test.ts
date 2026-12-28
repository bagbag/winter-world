import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Eye } from '../src/view/cabin/types.ts';
import { floorAt } from '../src/world/layout.ts';
import { DT, SIGHT, ride } from './fahrgast.ts';

test('Am Bahnhof steigt man auf den Bahnsteig aus, unterwegs nicht, und die Ansage kommt genau einmal davor', () => {
  const { w, r, t, show } = ride(), eye: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 }, calls: boolean[] = [];
  for (let i = 0; i < 12 / DT; i++) {
    w.step(DT);
    show(DT);
    r.passenger(t.name, eye, SIGHT);
    assert.equal(!!eye.after, t.state === 'hält', 'Nur im Stand gibt es einen Ausstieg');
    if (eye.after) assert.ok(Math.abs(eye.after.y - 0.75 - floorAt(eye.after.x, eye.after.z)) < 1.2, 'Man steht auf dem Bahnsteig');
    if (calls.at(-1) !== eye.stop!.near) calls.push(eye.stop!.near);
    assert.equal(eye.stop!.name, 'Bahnhof');
  }
  assert.deepEqual(calls, [true, false]);
});

test('Platz wechseln führt ans andere Fenster', () => {
  const { w, r, t } = ride(), a: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 }, b: Eye = { ...a };
  r.passenger(t.name, a, SIGHT);
  r.passenger(t.name, b, { ...SIGHT, across: true });
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.3);
  assert.ok(Math.cos(a.heading - b.heading) < 0.6, 'Der Blick geht zur anderen Seite');
  assert.ok(w && r.seats(t.name));
});
