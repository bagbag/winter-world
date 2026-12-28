import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionPlan } from '../src/regions/contract.ts';
import type { RegionKey } from '../src/world/table/regions.ts';

/**
 * Eine kleine Region kommt in die echte Welt, bevor der Lageplan entsteht. Deshalb eine eigene Datei und erst dann die Importe.
 * Ihr Weg führt aus der Stadt über Stadtgleis und Ring. Häuser und Empfänger prüft homes.test.ts.
 */
const plans: Partial<Record<RegionKey, RegionPlan>> = (await import('../src/regions/all-plans.ts')).plans;
const probe: RegionPlan = {
  key: 'streichholzwald', places: [],
  plots: [{ id: 'streichholzwald/probe', name: 'Probe', ground: [{ x0: -180, x1: -160, z0: -20, z1: -8 }], gates: { tor: [-160, -9] }, power: 'Streichholzwald', offers: [], budget: { triangles: 1, near: 1, moving: 1, calls: 1, lamps: 1, people: 1, ms: 1 } }],
  districts: { 'streichholzwald/probe': {
    places: [], houses: [{ key: 'amt', name: 'Forstamt', x: -170, z: -14, ry: 0, w: 4, d: 4, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' }],
    walk: { nodes: {}, links: [{ a: 'tor', b: 'tür:amt' }] },
  } },
};
// Nur die Stadt und die neue Region, egal, was sonst eingeschaltet ist
for (const k of Object.keys(plans) as RegionKey[]) if (k !== 'stadt') delete plans[k];
plans.streichholzwald = probe;
const { network } = await import('../src/regions/network.ts');
(network.paths as { a: string; b: string; mid?: [number, number][] }[]).push({ a: 'waldrand', b: 'streichholzwald:tor', mid: [[-94, -2.1], [-160, -2.1]] });
const { crossingDefs, doorNode, floorAt, heightAt, houses, poi, walk } = await import('../src/world/layout.ts');
const { ring } = await import('../src/world/table/index.ts');
await import('./nur-stadt.ts');
const { World } = await import('../src/sim/world.ts');

test('Eine neue Region steht auf ihrem Gelände und ist aus der Stadt zu Fuß erreichbar', () => {
  const h = houses.find((q) => q.key === 'streichholzwald/amt')!;
  assert.equal(h.id, houses.length - 1);
  assert.equal(h.y, heightAt(-170, -14));
  assert.equal(h.shell, 'eigen');
  const way = walk[poi.waldrand!]!.links.find((l) => l.to === poi['streichholzwald:tor'])!;
  assert.deepEqual(way.crossings.map((c) => c.i >= crossingDefs.length), [false, true], 'erst das Stadtgleis, dann der Ring');
  const back = walk[poi['streichholzwald:tor']!]!.links.find((l) => l.to === poi.waldrand)!;
  way.crossings.forEach((c, k) => assert.ok(Math.abs(c.s + back.crossings[1 - k]!.s - way.len) < 1e-6));
  assert.ok(walk[doorNode[h.id]!]!.links.length > 0);
});

test('Ein Tag: Fußgänger und Ringzüge kommen sich am Übergang nicht in die Quere', { timeout: 9000 }, () => {
  const w = new World(network.lines[0]!.trains), p = w.people.list[0]!, from = poi.waldrand!, to = poi['streichholzwald:tor']!;
  let trips = 0, shut = 0;
  p.node = from;
  [p.x, p.z] = [walk[from]!.x, walk[from]!.z];
  const go = (function* () {
    for (;;) for (const n of [to, from]) {
      yield* w.people.walkTo(p, n);
      trips++;
    }
  })();
  p.script?.return();
  p.script = go;
  const o = { x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 };
  for (let i = 0; i < 660 * 10; i++) {
    w.step(0.1);
    if (w.ring.gates.some((g) => g.bar > 0.9)) shut++;
    if (p.x < -100) assert.ok(Math.abs(p.y - floorAt(p.x, p.z)) < 0.5, `Höhe bei ${p.x}, ${p.z}`);
    if (ring.nearest(p.x, p.z).d < 1) for (const v of w.ring.line.vehicles) v.cars.forEach((c, k) => {
      w.ring.line.carPose(v, k, o);
      assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > c.len / 2 + 0.3, `${v.name} fährt ${p.name} an`);
    });
  }
  assert.ok(trips > 3, `${trips} Wege`);
  assert.ok(shut > 0, 'keine Schranke am Ring schloss');
});
