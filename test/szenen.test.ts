import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jetzt } from '../src/regions/all-jetzt.ts';
import { Events } from '../src/sim/events.ts';
import { BALL, FLIEGER, SZENEN, flieger, schneeball, type Szene, type SzenenName } from '../src/sim/szenen.ts';
import { STEP, World } from '../src/sim/world.ts';
import { TABLE } from '../src/world/table/regions.ts';
import { heightAt } from '../src/world/layout.ts';

const NAMEN = Object.keys(SZENEN) as SzenenName[];

test('Ein Schauspiel steht unter „Gerade jetzt“, endet von selbst und kommt in die Zeitung', () => {
  for (const n of NAMEN) {
    const w = new World();
    w.hour = 11;
    assert.ok(w.events.spielt(n));
    assert.equal(w.events.spielt(n), false, 'zwei zugleich gibt es nicht');
    assert.ok(jetzt.some((q) => q.text === SZENEN[n].text && q.when(w)));
    for (let t = 0; t < SZENEN[n].dauer + 0.5; t += STEP) {
      w.time += STEP;
      w.events.step(STEP);
    }
    assert.equal(w.events.szenen.size, 0, n);
    assert.ok(!jetzt.some((q) => q.text === SZENEN[n].text && q.when(w)));
    assert.ok(w.chronicle.entries.some((e) => e.text === SZENEN[n].meldung), n);
  }
});

test('Nichts springt, nichts verlässt den Tisch, nichts verschwindet im Boden', () => {
  const bahnen: [string, number, (t: number) => { x: number; y: number; z: number }][] = NAMEN.map((n) => [n, SZENEN[n].dauer, (t) => (SZENEN[n] as Szene).wo(t, Events.balloon(11 + (t * 24) / 660))]);
  for (let i = 0; i < FLIEGER; i++) bahnen.push([`Flieger ${i}`, SZENEN.flieger.dauer, (t) => flieger(t, i)]);
  for (const [n, dauer, wo] of bahnen) {
    let alt = wo(0);
    for (let t = STEP; t < dauer; t += STEP) {
      const p = wo(t);
      assert.ok(Math.hypot(p.x - alt.x, p.y - alt.y, p.z - alt.z) < 1.6, `${n} springt bei ${t.toFixed(1)} s`);
      assert.ok(p.x > TABLE.x0 && p.x < TABLE.x1 && p.z > TABLE.z0 && p.z < TABLE.z1, `${n}: ${p.x} ${p.z}`);
      const [, i] = n.split(' '), flug = i === undefined ? -1 : t - +i * 0.42;
      if (flug > 5 && flug < 39) assert.ok(p.y > heightAt(p.x, p.z) + 1, `${n} streift bei ${t.toFixed(1)} s den Boden: ${p.x.toFixed(0)} ${p.y.toFixed(0)} ${p.z.toFixed(0)}`);
      alt = p;
    }
  }
  assert.ok(schneeball(BALL.liegt).r > 4 * schneeball(BALL.rollt).r, 'er wächst');
});
