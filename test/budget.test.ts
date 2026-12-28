import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Draw, Plot, RegionPlan, RegionScene, Site, View } from '../src/regions/contract.ts';

// Schilder und Karten malen beim Aufbau auf eine Zeichenfläche. Gezählt werden nur Dreiecke, deshalb genügt eine, die alles hinnimmt.
const ink: unknown = new Proxy(() => undefined, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : ink),
  apply: () => ink,
  set: () => true,
});
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ink }) } });
const { makeRng } = await import('../src/core/math.ts');
const { seedOf } = await import('../src/core/per-world.ts');
const { plots } = await import('../src/regions/all-plots.ts');
const { World } = await import('../src/sim/world.ts');
const { Geo } = await import('../src/view/geo.ts');
const { addRegion } = await import('../src/world/compose.ts');
const { QUARTERS, heightAt, houses } = await import('../src/world/layout.ts');

// Auch rohe Regionen zählen: Wer einschaltet, soll das Budget schon kennen.
const regions = new Map<string, RegionScene>(), all = { houses: [...houses], walk: [], poi: {}, doorNode: [], decks: [] };
for (const key of new Set(plots.map((p) => p.id.split('/')[0]!))) {
  const { plan } = (await import(`../src/regions/${key}/plan.ts`)) as { plan: RegionPlan }, { scene } = (await import(`../src/regions/${key}/build.ts`)) as { scene: RegionScene };
  regions.set(key, scene);
  if (!houses.some((h) => h.key.startsWith(`${key}/`)) && key !== 'stadt') addRegion(all, plan, heightAt);
}

const world = new World();
const corners = (g: THREE.BufferGeometry): number => (g.index ?? g.getAttribute('position')).count;
/** Dreiecke, die ein `draw` in den Sammler legt */
function count(draw: Draw, q: number): number {
  const g = new Geo();
  g.q = q;
  draw(g);
  return g.parts.reduce((n, p) => n + corners(p.shape), 0) / 3;
}
function own(root: THREE.Object3D | undefined): number {
  let n = 0;
  root?.traverse((o) => {
    if (o instanceof THREE.Mesh) n += (corners(o.geometry) / 3) * (o instanceof THREE.InstancedMesh ? o.count : 1);
  });
  return n;
}

/**
 * Baut ein Areal wie `Scenery`, zählt aber nur. Bewegtes zählt in seiner feinsten Stufe, je Exemplar.
 * Nah ist, was über `Site.near` kommt. Markt und Werkstatt bauen eigene Netze, bei ihnen greift nur die Gesamtgrenze.
 */
function measure(plot: Plot): { fixed: number; near: number; moving: number; own: number } {
  const q = QUARTERS.indexOf(plot.power), later: Draw[] = [];
  const region = plot.id.split('/')[0]!;
  let moving = 0;
  const site: Omit<Site, 'g'> = {
    q, world, rng: makeRng(seedOf(plot.id)),
    near: (_x, _z, draw) => void later.push(draw),
    interior: () => (draw) => draw,
    part: (draw) => {
      moving += count(typeof draw === 'function' ? draw : draw[0]!.draw, q);
      return new THREE.Object3D();
    },
    house: (key) => all.houses.find((h) => h.key === (region === 'stadt' ? key : `${region}/${key}`))!,
    lamp: (l) => ({ ...l, q: l.q ?? q, color: new THREE.Color(l.color) }),
    window: () => undefined, chimney: () => undefined, puff: () => undefined,
    sign: () => ({ write: () => undefined }),
  };
  const views: (View | null)[] = [];
  const fixed = count((g) => void views.push(regions.get(region)!.districts[plot.id]!.build({ ...site, g })), q);
  // Nahdetails laufen auch in der Anwendung erst nach dem Aufbau.
  const near = later.reduce((n, draw) => n + count(draw, q), 0);
  return { fixed, near, moving, own: views.reduce((n, v) => n + own(v?.group) + own(v?.detail?.group), 0) };
}

for (const plot of plots) test(`${plot.name} (${plot.id}) hält sein Budget`, (t) => {
  const m = measure(plot), sum = Math.round(m.fixed + m.near + m.own), { triangles, near, moving } = plot.budget;
  const text = `${plot.id}: fest ${sum} von ${triangles}, davon nah ${Math.round(m.near)} von ${near}, bewegt ${Math.round(m.moving)} von ${moving}`;
  t.diagnostic(text);
  assert.ok(sum + m.moving > 0, 'nichts gezählt');
  assert.ok(sum <= triangles && m.near <= near && m.moving <= moving, text);
});
