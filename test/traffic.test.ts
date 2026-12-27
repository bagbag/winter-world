import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crossingDefs, lanes, type Lane } from '../src/world/layout.ts';
import type { Vehicle } from '../src/sim/traffic.ts';
import { STEP, World } from '../src/sim/world.ts';

const lane = (edge: string, dir: 1 | -1): Lane => lanes.find((l) => !l.conn && l.edge.id === edge && l.dir === dir)!;
const idle = function* (): Generator<void, void, void> {
  for (;;) yield;
};

/**
 * Am Übergang i liegen zwischen Gleis und Kreuzung nur 4,8 Einheiten. `out` will über Gleis und Kreuzung hinaus, `into` kommt über die Kreuzung herein.
 * Ein Zug schließt die Schranke genau dann, wenn beide unterwegs sind. Früher stand `out` mit dem Heck auf dem Gleis und `into` hielt die Kreuzung.
 */
function meet(i: 0 | 1, outAt: number, inAt: number, train: number, len: number): string | null {
  const w = new World();
  w.hour = 12;
  w.weather.auto = false;
  w.rail.trains.length = 1;
  const def = crossingDefs[i]!, t = w.rail.trains[0]!;
  Object.assign(t, { edge: 'front', s: def.sTrack - 36 - train, v: 6, prev: 'lake' });
  t.done.add('bahnhof');
  if (t.s < t.len) Object.assign(t, { edge: 'lake', prev: 'front', s: t.s + 400 });
  for (const c of w.traffic.cars) c.script = idle();
  const put = (c: Vehicle, l: Lane, s: number, goal: Lane) => {
    Object.assign(c, { lane: l, s, parked: false, lat: 0, latGoal: 0, v: 3, len, trail: [], route: [] });
    c.script = w.traffic.driveTo(c, goal, goal.path.len / 2);
  };
  const [a, b] = w.traffic.cars as [Vehicle, Vehicle];
  const outer = lane('front', i ? 1 : -1), inner = lane('front', i ? -1 : 1), side = i ? lane('süd2', 1) : lane('süd1', -1), away = i ? lane('ost1', 1) : lane('west', -1);
  const x = outer.crossings.find((q) => q.i === i)!.s;
  put(a, outer, x - outAt, away);
  put(b, side, side.path.len - inAt, inner);
  const still = [0, 0];
  for (let k = 0; k < 70 / STEP; k++) {
    w.time += STEP;
    w.rail.step(STEP);
    w.traffic.step(STEP);
    for (const [n, c] of [a, b].entries()) {
      const done = c.route.length === 0 && Math.abs(c.s - c.stopAt!.s) < 0.2;
      still[n] = done || c.v > 0.05 ? 0 : still[n]! + STEP;
      if (still[n]! > 40) return `${c.name} steht auf ${c.lane.edge.id} bei ${c.s.toFixed(1)}/${c.lane.path.len.toFixed(1)}, Schranke ${w.rail.crossings[i]!.bar.toFixed(2)}, Zug ${t.v.toFixed(1)}`;
    }
    const g = w.rail.crossings[i]!, on = w.traffic.onCrossing(i);
    assert.ok(!(on && g.bar > 0.5), `Schranke senkt sich auf ein Auto: ${[a, b].map((c) => `${c.name} ${c.lane.edge.id}${c.lane.conn} ${c.s.toFixed(1)}/${c.lane.path.len.toFixed(1)} v${c.v.toFixed(1)}`)} ${g.bar} ${g.closed} ${i} ${len} ${outAt} ${inAt} ${train}`);
  }
  return a.route.length || b.route.length ? 'nicht angekommen' : null;
}

test('Übergang dicht an der Kreuzung: niemand bleibt mit dem Heck auf dem Gleis stehen', { timeout: 300_000 }, () => {
  const stuck: string[] = [];
  let n = 0;
  for (const i of [0, 1] as const)
    for (const len of [2.7, 3.4, 3.6])
      for (const outAt of [4, 8])
        for (const inAt of [3, 6, 10])
          for (const train of [0, 3, 6, 10, 15, 20]) {
            n++;
            const r = meet(i, outAt, inAt, train, len);
            if (r) stuck.push(`Übergang ${i}, Länge ${len}, ${outAt}/${inAt}/${train}: ${r}`);
          }
  assert.deepEqual(stuck, [], `${stuck.length} von ${n}`);
});
