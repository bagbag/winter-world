import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { plans } from '../src/regions/all-plans.ts';
import { hindernisse } from '../src/regions/klemmenau/land/build.ts';
import { TAKTGEBER } from '../src/regions/klemmenau/land/lage.ts';
import { bahnen, funke, gesperrt, größe, perle, weglänge } from '../src/regions/klemmenau/land/funken.ts';
import { taktStand } from '../src/regions/klemmenau/land/taktgeber.ts';
import { EIGEN } from '../src/regions/klemmenau/dienst.ts';
import { drahtwege } from '../src/regions/klemmenau/umspannwerk/index.ts';
import { ledStand } from '../src/regions/klemmenau/umspannwerk/riesenled.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { World } from '../src/sim/world.ts';
import { landTrees } from '../src/view/table/landscape.ts';
import { heightAt } from '../src/world/layout.ts';

test('Funken rollen durch nichts hindurch und springen nicht', () => {
  const h = hindernisse(), wege = bahnen(h), wald = landTrees(0).filter((t) => t.x > 120 && t.x < 380 && Math.abs(t.z) < 75), alle = Object.values(plans).flatMap((p) => [p!, ...Object.values(p!.districts)]).flatMap((c) => c.blocks ?? []);
  assert.ok(wege.length >= 6, `nur ${wege.length} Bahnen`);
  // Auch im Westen, der sonst leer ist
  assert.ok(wege.some(({ p }) => p.xs[0]! < 160));
  for (const [nr, b] of wege.entries()) {
    // Auch Bauten fremder Gegenden zählen, etwa am Rand
    for (let s = 0; s < b.p.len; s += 0.25) {
      const { x, z } = b.p.at(s, pose());
      assert.ok(größe(b, s) < 0.35 || wald.every((t) => Math.hypot(t.x - x, t.z - z) > t.s * 0.8 + 0.4), `Bahn ${nr} streift bei ${x.toFixed(1)}/${z.toFixed(1)} einen Baum`);
      if (gesperrt({ blocks: alle, runde: h.runde }, x, z)) assert.ok(größe(b, s) < 0.35, `Bahn ${nr} läuft bei ${x.toFixed(1)}/${z.toFixed(1)} durch etwas hindurch`);
    }
    let vor = funke(b.p.len, nr, 0);
    for (let t = 1 / 60; t < 30; t += 1 / 60) {
      const f = funke(b.p.len, nr, t);
      if (f && vor) assert.ok(Math.abs(f.s - vor.s) < 0.3 && Math.abs(f.hoch - vor.hoch) < 0.3, `Bahn ${nr} springt bei ${t.toFixed(2)}`);
      else if (f || vor) assert.ok((f ?? vor)!.k < 0.25, `Bahn ${nr} taucht bei ${t.toFixed(2)} auf`);
      vor = f;
      const still = funke(b.p.len, nr, t, true);
      assert.ok(!still || Math.abs(still.hoch) < 1e-9);
    }
  }
});

test('Perlen laufen den Draht entlang', () => {
  for (const weg of drahtwege(heightAt)) {
    const len = weglänge(weg);
    let vor = perle(weg, len, 0, 5, 0);
    for (let t = 1 / 60; t < 40; t += 1 / 60) {
      const p = perle(weg, len, 0, 5, t);
      if (p.k > 0.2 && vor.k > 0.2) assert.ok(Math.hypot(...p.at.map((v, i) => v - vor.at[i]!)) < 0.35, `Sprung bei ${t.toFixed(2)}`);
      vor = p;
    }
  }
});

test('Ohne Strom schläft der Taktgeber, und die große Lampe bleibt aus', () => {
  const w = new World();
  w.time = 0.75;
  const wach = taktStand(w), g = griffe.get(TAKTGEBER)!;
  assert.ok(Math.abs(wach.takt) > 0.9 && wach.müde < 0.1);
  assert.equal(g.nein!(w), null);
  assert.ok(Math.abs(taktStand(w, true).takt) < 0.4);
  w.power.level[EIGEN] = 0;
  const aus = taktStand(w);
  assert.ok(aus.takt === 0 && aus.müde === 1);
  assert.equal(typeof g.nein!(w), 'string');
  assert.equal(ledStand(w).farbe, -1);
});

test('Die große Lampe leuchtet, wenn die Kinder rennen, und geht in der Pause aus', () => {
  const w = new World(), farben = new Set<number>();
  w.hour = 9;
  for (let i = 0; i < 15 * 60; i++) { w.step(1 / 15); farben.add(ledStand(w).farbe); }
  assert.ok(farben.has(-1) && farben.size >= 3, [...farben].join());
});
