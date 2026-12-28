import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARMLÄNGE } from '../src/view/cabin/company.ts';
import { DT, SIGHT, ride } from './fahrgast.ts';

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
        assert.ok(Math.hypot(p.x, p.z) >= ARMLÄNGE, `${k} läuft dicht am Betrachter vorbei`);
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
