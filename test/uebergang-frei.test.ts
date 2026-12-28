import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';

const DT = 1 / 15;

test('Bei Stromausfall stauen sich die Züge vor dem Bahnhof, aber nie auf einem Bahnübergang: Sonst käme Elektrikerin Volta nicht durch', () => {
  let queued = 0;
  for (const mit of [true, false]) for (const route of ['auto', 'stadt'] as const) for (const at of [5, 65, 110, 215, 260]) {
    const w = new World(mit ? network.lines[0]!.trains : []), { rail, ring } = w, shut = rail.crossings.map(() => 0);
    rail.route = route;
    for (let i = 0; i < (at + 230) / DT; i++) {
      // Die fünf Viertel der Stadt fallen aus, am Kragenknopf brennt noch Licht: So rücken alle Züge bis zum Bahnhof nach.
      if (i * DT >= at) w.power.level.fill(0, 0, 5);
      w.time += DT;
      rail.step(DT);
      ring.step(DT, rail.collecting);
      if (i * DT < at + 150) continue;
      rail.crossings.forEach((c, k) => {
        shut[k] = c.closed ? shut[k]! + DT : 0;
        assert.ok(shut[k]! < 60, `Übergang ${k} bleibt zu (${route}, ${mit ? 'mit' : 'ohne'} Ring, Ausfall nach ${at} s): ${rail.trains.map((t) => `${t.name} ${t.edge} ${t.s.toFixed(0)}`).join(', ')}`);
      });
    }
    if (rail.trains.filter((t) => t.v < 0.05).length === 3) queued++;
    // Mit dem Strom kommt alles wieder in Gang.
    w.power.level.fill(1);
    const from = rail.departures;
    for (let i = 0; i < 90 / DT; i++) {
      w.time += DT;
      rail.step(DT);
      ring.step(DT, rail.collecting);
    }
    assert.ok(rail.departures > from + 1, 'danach fahren wieder Züge ab');
  }
  assert.ok(queued > 4, `nur ${queued} Staus`);
});
