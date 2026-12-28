import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionPlan } from '../src/regions/contract.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

const town = houses.filter((h) => !h.key.includes('/')).length;
const shell = { ry: 0, w: 4, d: 4, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true } as const;
/** Nahe an der Stadt und mit allen Rollen, nach denen die Stadt Wohnungen und Almen sucht */
const probe: RegionPlan = {
  key: 'harzmeer', plots: [], places: [], districts: {},
  houses: [
    { ...shell, key: 'probe-kate', x: 10, z: 90, role: 'wohn', name: 'Kate Probe' },
    { ...shell, key: 'probe-alm', x: 20, z: 90, role: 'chalet' },
    { ...shell, key: 'probe-krug', x: 0, z: 90, role: 'gasthof', name: 'Krug Probe' },
  ],
  walk: { nodes: { probe: [10, 96] }, links: [] },
};

test('Häuser einer Region behalten ihren Namen und bekommen weder Päckchen noch Bewohner der Stadt', async () => {
  addRegion({ houses, walk, poi, doorNode, decks }, probe, heightAt);
  // Erst jetzt laden: Die Simulation liest die Häuser beim Start.
  const { World } = await import('../src/sim/world.ts');
  const { receivers } = await import('../src/sim/parcels.ts');
  const w = new World(), added = houses.filter((h) => h.key.startsWith('harzmeer/probe-'));
  assert.equal(added.length, 3);
  assert.ok(added.every((h) => h.id >= town), 'die Häuser der Stadt behalten ihre Nummer');
  assert.equal(added[0]!.name, 'Kate Probe');
  assert.equal(added[2]!.name, 'Krug Probe');
  assert.ok(houses.every((h) => h.name), 'jedes Haus hat einen Namen');
  assert.ok(receivers.length > 40 && receivers.every((h) => h.id < town));
  assert.equal(w.pendingHouses, receivers.length);
  assert.ok(w.people.list.every((p) => !p.home || p.circle.region !== 'stadt' || p.home.id < town), 'niemand aus der Stadt wohnt in der Region');
  while (w.day < 3 && w.parcels.total <= 5) for (let i = 0; i < 10; i++) w.step(1 / 30);
  assert.ok(w.parcels.total > 5);
  assert.ok([...w.parcels.delivered, ...w.parcels.wishes, ...w.parcels.list.map((p) => p.house)].every((id) => id < town));
});
