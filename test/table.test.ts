import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { Path, meets, pose } from '../src/core/path.ts';
import { heightAt, houses } from '../src/world/layout.ts';
import { relief } from '../src/world/table/height.ts';
import { RIBBON, RIBBON_HALF, books, local } from '../src/world/table/shapes.ts';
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

test('Das Gelände sticht nicht durch die großen Bücher', () => {
  for (const b of books) {
    const c = Math.cos(b.ry), s = Math.sin(b.ry), top = b.y0 + 0.5;
    // Rundum am Schnitt entlang, einen halben Schritt hinter der Kante: Dort darf nur liegen, was unter dem Buch liegt.
    for (let i = 0; i < 40; i++) for (const [u, v] of [[(i / 39 - 0.5) * b.w, b.d / 2 - 0.5], [(i / 39 - 0.5) * b.w, 0.5 - b.d / 2], [b.w / 2 - 0.5, (i / 39 - 0.5) * b.d], [0.5 - b.w / 2, (i / 39 - 0.5) * b.d]] as const) {
      const x = b.x + u * c + v * s, z = b.z - u * s + v * c;
      if (books.some((o) => o !== b && o.y1 > top && Math.max(...local(o, x, z).map(Math.abs)) <= 1)) continue;
      const h = relief.buecherkuppen(x, z);
      assert.ok(h <= Math.max(top, 2.6), `Buch bei ${b.x.toFixed(0)}/${b.z.toFixed(0)}, y ${b.y0.toFixed(1)}: Gelände ${h.toFixed(1)} bei ${x.toFixed(1)}/${z.toFixed(1)}`);
    }
  }
});

test('Das Lesebändchen berührt kein Haus und quert das Gleis genau einmal, in einer Rinne', () => {
  const way = new Path(RIBBON);
  for (const h of houses) if (h.key.startsWith('buecherkuppen/')) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), a = (u * h.w) / 2, b = (v * h.d) / 2, { d } = way.nearest(h.x + a * c + b * s, h.z - a * s + b * c);
    assert.ok(d > RIBBON_HALF, `${h.name}: ${d.toFixed(2)} von der Mitte`);
  }
  const over = meets(ring, way);
  assert.equal(over.length, 1);
  assert.ok(ring.at(over[0]!.sa, pose()).y - heightAt(over[0]!.x, over[0]!.z) > 0.8);
});
