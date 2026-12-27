import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { World } from '../src/sim/world.ts';
import { railFront, railLake, railTown } from '../src/world/layout.ts';

// Beschriftungen der Oberflächen brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
Object.assign(globalThis, { document: { createElement: () => canvas } });
const { Rolling } = await import('../src/view/rolling/fleet.ts');
const { POINTS, TrackView } = await import('../src/view/rolling/trackwork.ts');
const DT = 1 / 30;
const LENGTH = { front: railFront.len, lake: railLake.len, town: railTown.len };

test('Räder rollen genau so weit, wie der Zug fährt', () => {
  // Verglichen wird mit dem Weg am Boden. `t.s` zählt auf dem Stammgleis, in der Ausweiche fährt der Zug aber weiter.
  const w = new World(), r = new Rolling(w), { rail } = w;
  const middle = (t: (typeof rail.trains)[number]) => rail.point(t, t.cars[0]!.len / 2, pose());
  r.update(w, DT);
  const start = rail.trains.map((t) => r.way(t.name)), driven = rail.trains.map(() => 0);
  for (let i = 0; i < 60 / DT; i++) {
    const before = rail.trains.map(middle);
    w.step(DT);
    r.update(w, DT);
    rail.trains.forEach((t, k) => {
      const p = middle(t);
      driven[k]! += Math.hypot(p.x - before[k]!.x, p.z - before[k]!.z);
    });
  }
  rail.trains.forEach((t, k) => {
    const rolled = r.way(t.name) - start[k]!;
    assert.ok(driven[k]! > 40, `${t.name} muss gefahren sein`);
    assert.ok(Math.abs(rolled - driven[k]!) < 0.005 * driven[k]!, `${t.name}: Rad ${rolled}, Zug ${driven[k]}`);
  });
});

for (const route of ['auto', 'stadt'] as const)
  test(`keine Weiche bewegt sich unter einem Zug oder liegt falsch (${route})`, () => {
    const w = new World(), v = new TrackView(), { rail } = w;
    rail.route = route;
    /** Steht irgendein Punkt des Zugs im Abschnitt? */
    const inside = (t: (typeof rail.trains)[number], zone: number) => {
      for (let d = 0; d <= t.len; d += 0.5) {
        const e = t.s >= d ? t.edge : t.prev, s = t.s >= d ? t.s - d : LENGTH[t.prev] + t.s - d;
        if (rail.zones[zone]!.parts.some(([q, a, b]) => q === e && s > a && s < b)) return true;
      }
      return false;
    };
    let passed = 0, moves = 0;
    for (let i = 0; i < 420 / DT; i++) {
      const before = [...v.set];
      w.step(DT);
      v.update(w, DT);
      POINTS.forEach((p, k) => {
        const moved = v.set[k] !== before[k];
        if (moved) moves++;
        for (const t of rail.trains) {
          if (!inside(t, p.zone)) continue;
          passed++;
          assert.ok(!moved, `Weiche ${k} bewegt sich unter ${t.name}`);
          assert.equal(v.set[k], p.takes(t, rail.nextEdge(t, 'front')) ? 1 : 0, `Weiche ${k} liegt falsch für ${t.name}`);
        }
      });
    }
    assert.ok(passed > 0 && moves > 0, 'es müssen Weichen umgelegt und befahren worden sein');
  });
