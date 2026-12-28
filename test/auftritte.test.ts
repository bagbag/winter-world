import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AUFTRITTE, type Auftritt, type AuftrittName } from '../src/regions/klemmenau/katzenwarte/auftritte.ts';
import { jetzt } from '../src/regions/all-jetzt.ts';
import { katzen } from '../src/sim/stories/katze.ts';
import { STEP, World } from '../src/sim/world.ts';
import { TABLE } from '../src/world/table/regions.ts';

const NAMEN = Object.keys(AUFTRITTE) as AuftrittName[];
/** Nur Ereignisse und Geschichten: Die übrige Welt spielt hier keine Rolle. */
const lauf = (w: World, sec: number): void => {
  for (let i = 0; i < sec / STEP; i++) {
    w.time += STEP;
    w.events.step(STEP);
    w.stories.step(STEP);
  }
};

test('Ein Auftritt endet von selbst, lässt Strom und Katzengeschichte in Ruhe und steht danach in der Chronik', () => {
  for (const n of NAMEN) {
    const w = new World();
    w.hour = 12;
    w.stories.step(0);
    const vorher = w.stories.save()[katzen.id];
    assert.ok(w.events.zeigt(n));
    assert.equal(w.events.zeigt(n), false, 'zweimal zugleich geht nicht');
    assert.ok(jetzt.some((q) => q.text === AUFTRITTE[n].text && q.when(w)), 'steht unter „Gerade jetzt“');
    lauf(w, AUFTRITTE[n].dauer + 0.5);
    assert.equal(w.events.auftritt, null, n);
    assert.ok(!jetzt.some((q) => q.text === AUFTRITTE[n].text && q.when(w)), n);
    assert.equal(w.power.out, false, n);
    assert.deepEqual(w.stories.save()[katzen.id], vorher, n);
    assert.ok(w.chronicle.entries.some((e) => e.text === AUFTRITTE[n].meldung), n);
  }
});

test('Der große Besuch geht vor', () => {
  const w = new World();
  w.hour = 12;
  w.events.zeigt(NAMEN[0]!);
  lauf(w, 3);
  assert.ok(w.events.trigger('katze'));
  assert.equal(w.events.auftritt, null);
  assert.equal(w.events.zeigt(NAMEN[0]!), false);
});

test('Sie springt nie im Bild und bleibt, solange sie zu sehen ist, am Tischrand', () => {
  for (const n of NAMEN) {
    const a: Auftritt = AUFTRITTE[n];
    let alt: readonly number[] | null = null;
    for (let t = 0; t < a.dauer; t += 1 / 30) {
      const { at } = a.platz(t), { ort, weg } = a.stand(t), jetzt = [...at, ...ort, weg];
      assert.ok(jetzt.every(Number.isFinite), `${n} ${t}`);
      if (alt) for (const [i, v] of jetzt.entries()) assert.ok(Math.abs(v - alt[i]!) < 2.5, `${n} bei ${t.toFixed(2)} s: ${v} statt ${alt[i]}`);
      alt = jetzt;
      const [x, , z] = a.kopf(t);
      assert.ok(x > TABLE.x0 - 60 && x < TABLE.x1 + 60 && z > TABLE.z0 - 60 && z < TABLE.z1 + 60, `${n} ${x} ${z}`);
    }
  }
});
