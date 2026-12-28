import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { World } from '../src/sim/world.ts';
import type { Eye } from '../src/view/cabin/types.ts';
import { Rolling } from '../src/view/rolling/fleet.ts';
import { SIGHT } from './fahrgast.ts';

test('Im Postbus fährt man bis zur Haltestelle mit, steigt am Wartepunkt aus, und in der Pause ist Endstation', () => {
  const w = new World(), r = new Rolling(w), cam = new THREE.PerspectiveCamera(), bus = w.traffic.cars.find((c) => c.kind === 'bus')!, id = `fahrzeug:auto-${bus.id}`, eye: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  assert.ok(r.seats(id));
  let halts = 0, calls = 0, near = false, over = false;
  for (let i = 0; i < 12000 && !(halts > 1 && over); i++) {
    w.step(0.1);
    const on = r.passenger(id, eye, SIGHT);
    assert.equal(!on, !bus.tour);
    if (!on) {
      over = true;
      continue;
    }
    if (i % 40 === 0) {
      cam.position.set(eye.x, eye.y, eye.z);
      cam.updateMatrixWorld();
      r.update(w, 0.1, cam);
    }
    const { stop, after } = eye;
    assert.equal(stop!.name, bus.tour!.stop.name);
    assert.equal(!!after, stop!.here);
    if (after) assert.ok(Math.hypot(after.x - bus.tour!.stop.wait[0], after.z - bus.tour!.stop.wait[1]) < 5);
    if (stop!.near && !near) calls++;
    if (near && stop!.here) halts++;
    near = stop!.near;
  }
  assert.ok(halts > 1, 'Er hält unterwegs');
  assert.equal(calls, halts, 'Zu jedem Halt eine Ansage');
  assert.ok(over, 'Nach der Runde macht er Pause');
});

test('Im Postbus wiegt man sich mit dem gefahrenen Weg', () => {
  const w = new World(), r = new Rolling(w), bus = w.traffic.cars.find((c) => c.kind === 'bus')!, id = `fahrzeug:auto-${bus.id}`, eye: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 }, cam = new THREE.PerspectiveCamera();
  while (bus.v < 2) w.step(0.1);
  let first = Number.NaN;
  for (let i = 0; i < 30; i++) {
    w.step(0.1);
    r.passenger(id, eye, SIGHT);
    r.update(w, 0.1, cam);
    if (i === 1) first = eye.way!;
  }
  assert.ok(eye.way! > first + 2);
});
