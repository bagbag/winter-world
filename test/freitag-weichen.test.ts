import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { network } from '../src/regions/network.ts';
import { FREITAG, RING_POINTS } from '../src/sim/freitag.ts';
import { World } from '../src/sim/world.ts';
import { LINK_IN, LINK_OUT, railFront } from '../src/world/layout.ts';
import { ring } from '../src/world/table/index.ts';

// Beschriftungen der Oberflächen brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
Object.assign(globalThis, { document: { createElement: () => canvas } });
const { POINTS, TrackView } = await import('../src/view/rolling/trackwork.ts');
const DT = 1 / 30;

test('Die vier Weichen der Verbindung bewegen sich nie unter einem Zug und liegen richtig, wenn einer kommt', () => {
  const w = new World(network.lines[0]!.trains), v = new TrackView(), o = { ...pose(), dy: 0 };
  // Nummer in `set`, Gleis, auf dem sie liegt, ihr Bereich dort und der Bogen, den nur der Freitag nimmt
  const four = [
    [6, railFront, LINK_IN.to - 8, LINK_IN.to, LINK_IN.path], [7, railFront, LINK_OUT.from, LINK_OUT.from + 8, LINK_OUT.path],
    [POINTS.length, ring, RING_POINTS.herein[0], RING_POINTS.herein[0] + 9, LINK_IN.path], [POINTS.length + 1, ring, RING_POINTS.hinaus[1] - 9, RING_POINTS.hinaus[1], LINK_OUT.path],
  ] as const;
  const moves = [0, 0, 0, 0], used = [0, 0, 0, 0];
  // Am Kragenknopf kommt er zweimal vorbei: vom Nordbogen in die Stadt, danach aus der Stadt zum Südbogen. Dazwischen war er weit im Osten.
  let been = false;
  for (let i = 0; i < 800 / DT; i++) {
    const before = [...v.set];
    w.time += DT;
    w.rail.step(DT);
    w.ring.step(DT, w.rail.collecting);
    v.update(w, DT);
    if (i < 60) continue;
    const cars = [
      ...w.rail.trains.flatMap((t) => t.cars.map((_, k) => ({ own: false, name: t.name, ...w.rail.carPose(t, k, o) }))),
      ...w.ring.trains.flatMap(({ line, v: t }) => t.cars.map((_, k) => ({ own: t.id === FREITAG, name: t.name, ...line.carPose(t, k, o) }))),
    ];
    const loco = cars.find((c) => c.own)!;
    if (loco.x > -60) been = true;
    const on = LINK_IN.path.nearest(loco.x, loco.z);
    if (on.d < 0.5 && on.s < LINK_IN.meet) been = false;
    four.forEach(([n, path, a, b], k) => {
      const moved = v.set[n] !== before[n];
      if (moved) moves[k]!++;
      for (const c of cars) {
        const { s, d } = path.nearest(c.x, c.z);
        // Auf dem Nachbargleis fährt er vorbei.
        if (d > 1.2 || s < a || s > b || Math.abs(path.at(s, pose()).dx * c.dx + path.at(s, pose()).dz * c.dz) < 0.8) continue;
        assert.ok(!moved, `Weiche ${k} bewegt sich unter ${c.name}`);
        assert.equal(v.set[n], c.own && (k > 1 || been === (k === 1)) ? 1 : 0, `Weiche ${k} liegt falsch für ${c.name}`);
        used[k]!++;
      }
    });
  }
  assert.ok(Math.min(...moves, ...used) > 0, `umgelegt ${moves}, befahren ${used}`);
});
