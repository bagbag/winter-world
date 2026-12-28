// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIX, life, only, plan, probe, until } from './lives-welt.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { addRegion, quarterOf } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

/** Ein Tag mit Stromausfall in der Nacht und Zeitsprung am Vormittag; festgehalten wird, wer zur Stadt gehört. */
const day = (w: World): string[] => {
  const out: string[] = [], town = w.people.list.filter((p) => p.circle.region === 'stadt');
  const note = () => void out.push(`${w.day}/${w.hour.toFixed(2)} ${w.power.failed.slice(0, 6)} ${town.map((p) => [p.name, p.x, p.z, p.pose, p.hold, p.aim, p.note, p.within].join()).join(';')}`);
  until(w, 2, 2, note);
  assert.ok(w.power.blackout());
  until(w, 2, 10, note);
  w.hour = 14;
  until(w, 2, 21, note);
  return out;
};

test('Neue Bewohner ändern nichts an den Leuten der Stadt, auch nicht bei Stromausfall und Zeitsprung', () => {
  const before = day(new World());
  addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
  const w = new World();
  addLife(w.people, plan, life);
  const after = day(w), at = before.findIndex((s, i) => s !== after[i]);
  assert.equal(at, -1, `ab ${after[at]?.slice(0, 7)} ist etwas anders`);
  assert.equal(after.length, before.length);
});

test('Bewohner leben ihren Tag, bleiben unter sich und arbeiten unter Dach auch bei Sturm', () => {
  const w = new World();
  addLife(w.people, plan, life);
  const own = w.people.list.filter((p) => p.circle.region === 'harzmeer'), seen = new Set<string>(), who = (n: string): Person => own.find((p) => p.name === n)!;
  assert.equal(own.length, 4);
  until(w, 2, 12, () => own.forEach((p) => p.aim && seen.add(p.aim)));
  assert.deepEqual([...seen].sort(), ['harzmeer/probe:bank', 'harzmeer/probe:stube', 'harzmeer/probe:werkbank']);
  assert.ok(own.every((p) => p.z > 88 && Math.abs(p.x) < 40), 'niemand läuft in die Stadt');
  w.weather.set('sturm', 60);
  until(w, 2, 13);
  assert.equal(w.weather.kind, 'sturm');
  assert.equal(who('Probe-Isa').note, 'sägt');
  assert.equal(w.people.visits.at('harzmeer/probe:bank').length, 0);
});

test('Fällt nachts der Strom aus, steht der Zuständige auf und schaltet sein Viertel wieder ein', () => {
  const q = quarterOf('harzmeer'), w = new World(), alone = new World();
  addLife(w.people, plan, life);
  addLife(alone.people, plan, only(probe));
  until(w, 2, 1);
  const ohm = w.people.list.find((p) => p.name === 'Probe-Ohm')!;
  assert.ok(ohm.inside && !ohm.awake);
  w.power.blackout();
  until(w, 2, 1.2);
  assert.ok(w.power.failed[q]);
  let near = Infinity;
  until(w, 2, 3, () => (near = Math.min(near, Math.hypot(ohm.x - FIX[0], ohm.z - FIX[1]))));
  assert.ok(near < 0.1, 'er war dort');
  assert.ok(!w.power.failed[q]);
  until(w, 2, 5);
  assert.ok(ohm.inside && !ohm.awake, 'danach schläft er weiter');
  alone.power.blackout();
  until(alone, 1, 16);
  assert.ok(!alone.power.failed[q], 'ohne jemanden, der repariert, fällt nichts aus');
});
