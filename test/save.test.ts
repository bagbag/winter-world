import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionPlan } from '../src/regions/contract.ts';
import { network } from '../src/regions/network.ts';
import { receivers } from '../src/sim/parcels.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { STEP, World } from '../src/sim/world.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

const got = receivers.slice(3, 9);
const old = { v: 1, day: 4, hour: 17.5, snowman: 0.7, delivered: got.map((h) => h.id), misses: 12, at: 1_700_000_000_000 };
/** Einmal durch den Speicher des Browsers und in eine neue Welt */
const through = (raw: unknown): World => {
  const s = read(JSON.parse(JSON.stringify(raw))), w = new World();
  assert.ok(s);
  restore(w, s);
  return w;
};
const check = (w: World): void => {
  assert.deepEqual([w.day, w.hour, w.people.snowman, w.people.misses], [4, 17.5, 0.7, 12]);
  assert.deepEqual([...w.parcels.delivered].sort((a, b) => a - b), got.map((h) => h.id));
  assert.equal(w.pendingHouses, receivers.length - got.length);
  assert.ok(w.parcels.wishes.every((id) => !w.parcels.delivered.has(id)), 'niemand bekommt sein Päckchen zweimal');
};

test('Sichern und Laden: Häuser stehen mit Schlüssel im Stand, Stand 1 mit Nummern gilt weiter', () => {
  const w = through(old);
  check(w);
  const s = snapshot(w);
  assert.equal(s.v, 2);
  assert.deepEqual([...s.delivered].sort(), got.map((h) => h.key).sort());
  check(through(s));
  // Die Oberfläche legt eigene Felder daneben.
  check(through({ greeting: 'Hallo', route: 'auto', papers: [], ...s }));
});

test('Ein Stand überlebt neue Häuser und verschwundene Schlüssel', () => {
  const s = snapshot(through(old));
  const plan: RegionPlan = { key: 'harzmeer', plots: [], places: [], districts: {}, walk: { nodes: { probe: [10, 96] }, links: [] }, houses: [{ key: 'probe', x: 10, z: 90, ry: 0, w: 4, d: 4, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn' }] };
  addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
  check(through({ ...s, delivered: [...s.delivered, 'harzmeer/probe', 'abgerissen'] }));
});

test('Kaputte Stände werden verworfen, statt die Welt zu verbiegen', () => {
  for (const bad of [null, 'x', 7, {}, { ...old, v: 3 }, { ...old, delivered: undefined }, { ...old, hour: null }, { ...old, hour: 99 }, { ...old, day: 'vier' }, { ...old, snowman: -1 }]) assert.equal(read(bad), null);
  assert.deepEqual(read({ ...old, delivered: [-1, 1e9, null, {}, got[0]!.id] })!.delivered, [got[0]!.key]);
});

test('Die Ringzüge fahren nach dem Laden dort weiter, wo sie waren; ein unpassender Stand lässt sie am Startplatz', () => {
  const { trains } = network.lines[0]!, w = new World(trains), start = new World(trains).ring.line.save();
  for (let t = 0; t < 47; t += STEP) w.step(STEP);
  const was = w.ring.line.save();
  assert.notDeepEqual(was, start);
  const load = (ring: unknown) => {
    const s = read(JSON.parse(JSON.stringify({ ...snapshot(w), ring }))), fresh = new World(trains);
    assert.ok(s);
    restore(fresh, s);
    return fresh.ring.line.save();
  };
  assert.deepEqual(load(was), was);
  for (const bad of [undefined, 'x', [], [null, 7], was.slice(1), was.map((v) => ({ ...v, s: 'weit' })), was.map((v) => ({ ...v, s: v.s + 40 })), was.map((v) => ({ ...v, next: 99 })), was.map((v) => ({ ...v, s: was[0]!.s, left: was[0]!.left, next: was[0]!.next }))])
    assert.deepEqual(load(bad), start);
});

test('Geschichten: alter Stand ohne sie, Unsinn und ein echter Stand', () => {
  const w = new World(), start = w.stories.save();
  for (let t = 0; t < 3; t += STEP) w.step(STEP);
  const was = w.stories.save(), [id, first] = Object.entries(was).find(([, q]) => q.beats.length)!;
  const load = (stories: unknown) => through({ ...snapshot(w), stories }).stories.save();
  assert.deepEqual(load(was), was);
  const fresh = Object.values(load(undefined));
  assert.ok(fresh.every((q) => !q.beats.length) && fresh.length === Object.keys(start).length);
  for (const bad of [null, 7, 'x', [], [1], { [id]: null }, { [id]: { ...first, state: 'constructor' } }, { [id]: { ...first, facts: Object.fromEntries(Object.keys(first.facts).map((k) => [k, 'weit'])) } }, { [id]: { ...first, facts: 'x' } }, { [id]: { ...first, beats: 3 } }, { __proto__: null, fremd: first }]) assert.equal(load(bad)[id]!.beats.length, 0);
  // Ein kaputtes Kapitel fehlt, der Rest bleibt.
  assert.deepEqual(load({ ...was, [id]: { ...first, beats: [null, { what: 'toString', day: 1, hour: 1, n: 0 }, ...first.beats] } })[id], first);
});
