import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Train } from '../src/sim/rail.ts';

// Der Halt am Stadtgleis entsteht erst mit dem Streichholzwald. Der muss im Plan stehen, bevor der Lageplan entsteht.
const plans = (await import('../src/regions/all-plans.ts')).plans as Record<string, unknown>;
plans.streichholzwald = (await import('../src/regions/streichholzwald/plan.ts')).plan;
const { crossingDefs, railFront } = await import('../src/world/layout.ts');
const { STEP, World } = await import('../src/sim/world.ts');
const { HALLE } = await import('../src/regions/streichholzwald/kragenknopf/plan.ts');

test('Personenzüge halten an der Umladehalle und am Bahnhof, der Päckchenzug an der Umladehalle nur, wenn Ware bereitliegt; die Tafel nennt die Ankunft am Bahnhof', () => {
  const w = new World(), stops = new Map<Train, string[]>(w.rail.trains.map((t) => [t, []])), last = new Map<Train, string | null>(), guess: { t: Train; at: number; eta: number }[] = [];
  const gate = crossingDefs.findIndex((c) => c.track === 'front' && c.x < -100);
  let open = 0;
  for (let i = 0; i < 260 / STEP; i++) {
    w.time += STEP;
    w.rail.step(STEP);
    w.ring.step(STEP, w.rail.collecting);
    for (const t of w.rail.trains) {
      if (t.stop && t.stop !== last.get(t)) {
        stops.get(t)!.push(t.stop);
        if (t.stop === 'kragenknopf') {
          const z = railFront.at(t.s - t.len / 2, { x: 0, y: 0, z: 0, dx: 0, dz: 1 }).z;
          assert.ok(Math.abs(z - HALLE[2]) < 0.3, `${t.name} hält bei ${z.toFixed(1)} statt mitten an der Halle`);
          guess.push({ t, at: w.time, eta: w.rail.eta(t) });
        }
        if (t.stop === 'bahnhof') for (const g of guess.splice(0).filter((q) => q.t === t || (guess.push(q), false))) assert.ok(Math.abs(w.time - g.at - g.eta) < 12, `${t.name}: ${g.eta.toFixed(0)} s angesagt, ${(w.time - g.at).toFixed(0)} s gebraucht`);
      }
      last.set(t, t.stop);
      if (t.stop === 'kragenknopf' && t.timer > 6 && !w.rail.crossings[gate]!.closed) open++;
    }
  }
  for (const [t, l] of stops) {
    if (t.kind === 'güter') {
      // Hier fährt kein Ringzug: Es kommt keine Ware nach, also lohnt kein Halt.
      assert.ok(!l.includes('kragenknopf'), `${t.name}: ${l}`);
      assert.ok(l.includes('werkstatt') && l.includes('güterhalle'), `${t.name}: ${l}`);
    }
    else {
      assert.ok(l.filter((s) => s === 'kragenknopf').length >= 1, `${t.name}: ${l}`);
      l.forEach((s, i) => assert.ok(!i || s !== l[i - 1], `${t.name} hält abwechselnd: ${l}`));
    }
  }
  assert.ok(open > 0, 'hinter dem haltenden Zug geht die Schranke auf');
});

test('Jeder Halt meldet genau eine Ankunft und eine Abfahrt, und danach fährt der Zug weiter', () => {
  const w = new World(), emit = w.emit.bind(w), events: string[] = [], halts: string[] = [], state = new Map<Train, { state: string; way: number }>();
  w.emit = (k, id) => {
    if (k === 'ankunft' || k === 'abfahrt') events.push(`${k} ${id}`);
    emit(k, id);
  };
  for (let i = 0; i < 400 / STEP; i++) {
    w.time += STEP;
    w.rail.step(STEP);
    for (const t of w.rail.trains) {
      const was = state.get(t), way = (was?.way ?? 100) + t.v * STEP;
      if (t.state === 'hält' && was?.state !== 'hält') {
        assert.ok(way > 25, `${t.name} hält nach ${way.toFixed(1)} schon wieder (${t.stop})`);
        if (t.stop === 'bahnhof') halts.push(`ankunft ${t.id}`);
        state.set(t, { state: t.state, way: 0 });
      } else {
        if (was?.state === 'abfahrbereit' && t.state === 'fährt' && t.stop === null && w.rail.departures > halts.filter((h) => h.startsWith('abfahrt')).length) halts.push(`abfahrt ${t.id}`);
        state.set(t, { state: t.state, way });
      }
    }
  }
  assert.ok(halts.length > 8, `nur ${halts.length} Meldungen`);
  assert.deepEqual(events, halts);
});
