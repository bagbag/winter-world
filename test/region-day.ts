import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionLife, RegionPlan, RegionScene } from '../src/regions/contract.ts';

/**
 * Schaltet eine Region ein, wie es all-plans, all-views und all-lives täten, und lässt sie einen Welttag laufen.
 * Je Region eine Testdatei: Der Lageplan entsteht einmal je Prozess, und jeder Lauf bleibt kurz.
 */
export async function regionDay(key: RegionLife['key']): Promise<void> {
  // Schilder malen beim Aufbau. Hier genügt eine Zeichenfläche, die alles hinnimmt.
  const ink: unknown = new Proxy(() => undefined, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : ink),
    apply: () => ink,
    set: () => true,
  });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ink }) } });
  const { plans } = (await import('../src/regions/all-plans.ts')) as { plans: Partial<Record<string, RegionPlan>> };
  const plan = (plans[key] ??= ((await import(`../src/regions/${key}/plan.ts`)) as { plan: RegionPlan }).plan);
  const { lives } = (await import('../src/regions/all-lives.ts')) as { lives: Partial<Record<string, RegionLife>> };
  lives[key] ??= ((await import(`../src/regions/${key}/life.ts`)) as { life: RegionLife }).life;
  const { scenes } = (await import('../src/regions/all-views.ts')) as { scenes: Record<string, RegionScene> };
  const scene = scenes[key] ?? ((await import(`../src/regions/${key}/build.ts`)) as { scene: RegionScene }).scene;
  for (const k of Object.keys(scenes)) delete scenes[k];
  scenes[key] = scene;

  const { network } = await import('../src/regions/network.ts');
  const { doorNode, floorAt, houses, poi, walk } = await import('../src/world/layout.ts');
  const { ring } = await import('../src/world/table/index.ts');
  const { World, DAY_SECONDS } = await import('../src/sim/world.ts');
  const { townSum } = await import('./town-sum.ts');
  const { Scenery } = await import('../src/view/scenery.ts');
  const { Color, PerspectiveCamera } = await import('three');

  const linked = (from: number): Set<number> => {
    const seen = new Set([from]);
    for (const a of seen) for (const l of walk[a]!.links) seen.add(l.to);
    return seen;
  };

  test(`${key}: Häuser und Wege schließen an, die Stadt bleibt stehen`, () => {
    const { houses: homes, roads } = townSum();
    assert.deepEqual({ houses: homes, roads }, { houses: '48187323', roads: 'eaab35a7' });
    for (const n of walk) assert.ok(Number.isFinite(floorAt(n.x, n.z)));
    for (const h of houses) if (h.key.startsWith(`${key}/`)) assert.ok(walk[doorNode[h.id]!]!.links.length, `${h.key} hat keinen Weg`);
    // Hinein kommt man zu Fuß aus der Stadt oder mit der Ringbahn. Manche Regionen haben nur den Bahnsteig.
    const own = Object.entries(poi).filter(([k]) => k.startsWith(`${key}:`) || k.startsWith(`${key}/`)).map(([, n]) => n!), town = linked(poi.waldrand!);
    const halt = own.find((n) => walk[n]!.links.length && network.lines[0]!.stops.some((s) => Math.hypot(s.at[0] - walk[n]!.x, s.at[1] - walk[n]!.z) < 8));
    assert.ok(halt !== undefined || own.some((n) => town.has(n)), 'weder Fußweg noch Bahnsteig');
  });

  test(`${key}: ein Welttag mit Bewohnern und Ringzügen, niemand gerät vor den Zug, und das Bild läuft mit`, { timeout: 9000 }, () => {
    const w = new World(network.lines[0]!.trains), eye = new PerspectiveCamera();
    const at = plan.plots[0]!.ground[0]!;
    eye.position.set((at.x0 + at.x1) / 2, 20, (at.z0 + at.z1) / 2 + 20);
    const view = new Scenery(w, { add: (x, z, r, color, q, power = 1, on) => ({ x, z, r, color: new Color(color), q, power, ...(on && { on }) }) }, [], [], () => undefined);
    for (const p of view.places) p.build();
    const steps = DAY_SECONDS * 10, car = { x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 }, { line } = w.ring;
    assert.ok(w.people.list.some((p) => p.circle.region === key), 'niemand wohnt hier');
    for (let i = 0; i < steps; i++) {
      w.step(0.1);
      if (i % 10 === 0) view.update(w, 1, eye);
      if (i % 3 === 0) for (const p of w.people.list) if (p.visible && ring.nearest(p.x, p.z).d < 1.2) for (const v of line.vehicles) v.cars.forEach((c, k) => {
        line.carPose(v, k, car);
        assert.ok(Math.hypot(car.x - p.x, car.z - p.z) > c.len / 2 + 0.3, `${v.name} fährt ${p.name} bei ${p.x.toFixed(0)}, ${p.z.toFixed(0)} an`);
      });
      if (i % 50 === 0) for (const p of w.people.list) assert.ok(Number.isFinite(p.x + p.y + p.z), p.name);
    }
    assert.equal(w.day, 2);
  });
}
