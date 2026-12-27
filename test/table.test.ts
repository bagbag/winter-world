import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { heightAt } from '../src/world/layout.ts';
import { BORDERS, FIRST_RELEASE_RAW, REGIONS, TABLE, builtFrom, inside, isCliff, joinRegions, landRoads, layWays, makeBoard, plantTable, regionAt, regionId, ring, type Raw, type RegionHeight } from '../src/world/table/index.ts';

const STATES: readonly (readonly [string, Raw])[] = [
  ['alles gebaut', new Set()], ['Erstausgabe', FIRST_RELEASE_RAW], ['alles roh', new Set(REGIONS.map((r) => regionId(r.key)))],
  ...REGIONS.slice(1).map((r) => [`${r.name} roh`, new Set([regionId(r.key)])] as const),
];
const surfaces = (raw: Raw): (readonly [string, RegionHeight])[] => {
  const natural = joinRegions(heightAt, builtFrom(raw));
  return [['Natur', natural], ['mit Wegen', layWays(natural, builtFrom(raw)).of]];
};

test('Die neun Regionen decken den Tisch lückenlos und ohne Überlappung', () => {
  for (let x = TABLE.x0 + 0.25; x < TABLE.x1; x += 0.5) for (let z = TABLE.z0 + 0.25; z < TABLE.z1; z += 0.5) {
    assert.equal(REGIONS.filter((r) => inside(r.bounds, x, z)).length, 1, `${x}, ${z}`);
  }
});

test('Die Stadt behält in jedem Zustand genau ihre Höhen', () => {
  for (const [name, raw] of STATES) {
    const board = makeBoard(heightAt, raw);
    for (let x = -120; x <= 120; x += 0.5) for (let z = -75; z <= 75; z += 0.5) if (board.height(x, z) !== heightAt(x, z)) assert.fail(`${name}: ${x}, ${z}`);
  }
});

test('Weiche Grenzen sind auf ihrer ganzen Länge stetig, auch wo drei Regionen zusammenstoßen', () => {
  let checked = 0;
  for (const [name, raw] of STATES) for (const [kind, of] of surfaces(raw)) for (const b of BORDERS) {
    if (isCliff(b.first, b.second, b.axis, builtFrom(raw))) continue;
    for (let t = b.from; t <= b.to; t += 0.5) {
      const at = (d: number): [number, number] => (b.axis === 'x' ? [b.at + d * b.side, t] : [t, b.at + d * b.side]);
      const step = Math.abs(of(b.first, ...at(-0.001)) - of(b.second, ...at(0.001)));
      assert.ok(step < 0.03, `${name}, ${kind}: ${b.first} → ${b.second} bei ${at(0)}: ${step}`);
      checked++;
    }
  }
  assert.ok(checked > 5000);
});

test('Jede Region hat überall endliche Höhe und gültige Bodenart, rohe Platten sind eben und voll gedeckt', () => {
  for (const [name, raw] of STATES) {
    const board = makeBoard(heightAt, raw);
    for (let x = -380; x <= 380; x += 4.7) for (let z = -240; z <= 240; z += 4.7) {
      const h = board.height(x, z), g = board.ground(x, z), where = `${name}: ${x}, ${z}`;
      assert.ok(Number.isFinite(h), where);
      assert.equal(g.region, regionId(regionAt(x, z)), where);
      for (const v of [g.r, g.g, g.b, g.cover]) assert.ok(v >= 0 && v <= 1, where);
      if (g.region !== 'region:stadt' && raw.has(g.region)) assert.ok(h < 0 && g.cover === 1 && g.belag === 'sperrholz', where);
    }
  }
});

test('Der Wald steht nur auf gebautem Land, fern der Wege und immer gleich', () => {
  const built = builtFrom(FIRST_RELEASE_RAW), of = layWays(joinRegions(heightAt, built), built).of, trees = plantTable(of, built);
  assert.ok(trees.length > 800);
  assert.deepEqual(plantTable(of, built), trees);
  for (const t of trees) {
    assert.equal(regionAt(t.x, t.z), 'streichholzwald');
    for (const p of [ring, ...landRoads.map((r) => r.path)]) assert.ok(p.nearest(t.x, t.z).d > 5, `Baum im Weg bei ${t.x}, ${t.z}`);
  }
});

test('Der Tisch bleibt frei von three und vom Lageplan der Stadt', () => {
  const dir = new URL('../src/world/table/', import.meta.url);
  for (const f of readdirSync(dir)) for (const [, from] of readFileSync(new URL(f, dir), 'utf8').matchAll(/from '([^']+)'/g)) assert.match(from!, /^\.\/|^\.\.\/\.\.\/core\//, `${f} bindet ${from} ein`);
});
