import assert from 'node:assert/strict';
import { World } from '../src/sim/world.ts';
import { railFront, railLake, railTown } from '../src/world/layout.ts';

// Beschriftungen der Oberflächen brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
Object.assign(globalThis, { document: { createElement: () => canvas } });
const { POINTS, TrackView } = await import('../src/view/rolling/trackwork.ts');
const DT = 1 / 30;
const LENGTH = { front: railFront.len, lake: railLake.len, town: railTown.len };

/** Sieben Minuten Betrieb: Keine Weiche bewegt sich unter einem Zug oder liegt für ihn falsch. */
export function weichen(route: 'auto' | 'stadt'): void {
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
}
