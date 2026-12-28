import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { World } from '../src/sim/world.ts';

// Beschriftungen der Oberflächen brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
Object.assign(globalThis, { document: { createElement: () => canvas } });
const { Rolling } = await import('../src/view/rolling/fleet.ts');
const DT = 1 / 30;

const SIGHT = { tall: false, calm: false, turned: false, across: false };
const ride = () => {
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

test('Im Wagen springt niemand, und am Halt kommen und gehen die Gäste zu Fuß', () => {
  const { w, t, show, now } = ride(), first = now(), left = new Set<string>(), came = new Set<string>();
  const guests = [...first].filter(([k]) => k.startsWith('Fahrgast '));
  assert.ok(guests.length > 0 && guests.every(([, p]) => p.pose === 'sitz' && p.alpha === 1), 'Beim Einsteigen sitzen alle schon');
  let last = first;
  for (let i = 0; i < 20 / DT; i++) {
    w.step(DT);
    show(DT);
    const next = now();
    for (const [k, p] of next) {
      const q = last.get(k);
      if (!q) assert.ok(p.alpha < 0.2, `${k} erscheint plötzlich`);
      else {
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.25, `${k} springt`);
        assert.ok(Math.abs(p.alpha - q.alpha) < 0.2, `${k} blitzt auf`);
      }
      if (!k.startsWith('Fahrgast ')) continue;
      if (t.state === 'fährt') assert.equal(p.pose, 'sitz', 'Vor dem Halt bleiben alle sitzen');
      if (p.pose === 'geh') {
        (first.has(k) ? left : came).add(k);
        assert.ok(Math.hypot(p.x, p.z) > 0.28, `${k} läuft durch den Betrachter`);
      }
    }
    for (const [k, q] of last) if (!next.has(k)) assert.ok(q.alpha < 0.2, `${k} verschwindet plötzlich`);
    last = next;
  }
  assert.ok(left.size > 0 && came.size > 0, `Am Halt gehen ${left.size} und kommen ${came.size}`);
});

test('Herr Eilig setzt sich dem Betrachter nicht auf den Schoß', () => {
  const { w, r, t, show } = ride(), { eilig } = w.people;
  Object.assign(eilig, { aboard: t.name, visible: false });
  // Erst steht der namenlose Gast auf, dann erscheint er.
  for (let i = 0; i < 90; i++) show(DT);
  const f = r.riders.find((q) => q.name === eilig.name), all = r.riders.filter((q) => q.alpha > 0);
  assert.ok(f && f.alpha > 0.99, `Er hat einen Platz im Wagen, sichtbar zu ${f?.alpha}`);
  const eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  r.passenger(t.name, eye, SIGHT);
  for (const [i, a] of all.entries()) {
    assert.ok(Math.hypot(a.x - eye.x, a.z - eye.z) > 0.4, `${a.name} sitzt auf dem Platz des Betrachters`);
    for (const b of all.slice(i + 1)) if (a.y === b.y && a.pose === 'sitz' && b.pose === 'sitz') assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.3, `${a.name} und ${b.name} teilen einen Platz`);
  }
});
