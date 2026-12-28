import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/sim/world.ts';

// Beschriftungen der Oberflächen brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
Object.assign(globalThis, { document: { createElement: () => canvas } });
const { Rolling } = await import('../src/view/rolling/fleet.ts');
export const DT = 1 / 30;

export const SIGHT = { tall: false, calm: false, turned: false, across: false };
/** Sitzt im Roten Brummer, kurz vor dem Bahnhof. */
export const ride = () => {
  const w = new World(), r = new Rolling(w), t = w.rail.trains[2]!, eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 }, camera = new THREE.PerspectiveCamera();
  while (t.state !== 'fährt' || !(w.rail.eta(t) > 0 && w.rail.eta(t) < 2)) w.step(1 / 15);
  const show = (dt: number): void => {
    assert.ok(r.passenger(t.name, eye, SIGHT), 'Wer sitzt, bleibt sitzen');
    camera.position.set(eye.x, eye.y, eye.z);
    camera.updateMatrixWorld();
    r.update(w, dt, camera);
  };
  // Der erste Durchgang setzt den Wagen erst hin und misst die Entfernung.
  show(DT);
  show(DT);
  const now = () => new Map(r.riders.filter((f) => f.alpha > 0 || f.name?.startsWith('Fahrgast ')).map((f) => [f.name!, { x: f.x - eye.x, z: f.z - eye.z, alpha: f.alpha, pose: f.pose }]));
  return { w, r, t, show, now };
};
