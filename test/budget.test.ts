import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { stelle, type Texte } from '../src/sprache/index.ts';
import type { Budget, Draw, RegionPlan, RegionScene, Scene, Site, View } from '../src/regions/contract.ts';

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
const { QUARTERS, heightAt, houses, quarterOf } = await import('../src/world/layout.ts');

// Auch rohe Regionen zählen: Wer einschaltet, soll das Budget schon kennen.
const regions = new Map<string, RegionScene>(), plans: RegionPlan[] = [], all = { houses: [...houses], walk: [], poi: {}, doorNode: [], decks: [] };
for (const key of new Set(plots.map((p) => p.id.split('/')[0]!))) {
  const { plan } = (await import(`../src/regions/${key}/plan.ts`)) as { plan: RegionPlan }, { scene } = (await import(`../src/regions/${key}/build.ts`)) as { scene: RegionScene };
  regions.set(key, scene);
  plans.push(plan);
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
function measure(id: string, scene: Scene, q: number): { fixed: number; near: number; moving: number; own: number; lamps: number } {
  const later: Draw[] = [], region = id.split('/')[0]!;
  let moving = 0, lamps = 0;
  const site: Omit<Site, 'g'> = {
    q, world, rng: makeRng(seedOf(id)),
    near: (_x, _z, draw) => void later.push(draw),
    schrift: (_x, _z, draw) => void later.push(draw),
    interior: () => (draw) => draw,
    part: (draw) => {
      moving += count(typeof draw === 'function' ? draw : draw[0]!.draw, q);
      return new THREE.Object3D();
    },
    house: (key) => all.houses.find((h) => h.key === (region === 'stadt' ? key : `${region}/${key}`))!,
    lamp: (l) => (lamps++, { ...l, q: l.q ?? q, color: new THREE.Color(l.color) }),
    window: () => undefined, chimney: () => undefined, puff: () => undefined,
    sign: () => ({ write: () => undefined }),
  };
  const views: (View | null)[] = [];
  const fixed = count((g) => void views.push(scene.build({ ...site, g })), q);
  // Nahdetails laufen auch in der Anwendung erst nach dem Aufbau.
  const near = later.reduce((n, draw) => n + count(draw, q), 0);
  return { fixed, near, moving, lamps, own: views.reduce((n, v) => n + own(v?.group) + own(v?.detail?.group), 0) };
}

function check(id: string, m: ReturnType<typeof measure>, { triangles, near, moving }: Budget): string {
  const sum = Math.round(m.fixed + m.near + m.own);
  const text = `${id}: fest ${sum} von ${triangles}, davon nah ${Math.round(m.near)} von ${near}, bewegt ${Math.round(m.moving)} von ${moving}`;
  assert.ok(sum + m.moving > 0, 'nichts gezählt');
  assert.ok(sum <= triangles && m.near <= near && m.moving <= moving, text);
  return text;
}

for (const plot of plots) test(`${plot.name} (${plot.id}) hält sein Budget`, (t) => {
  t.diagnostic(check(plot.id, measure(plot.id, regions.get(plot.id.split('/')[0]!)!.districts[plot.id]!, QUARTERS.indexOf(plot.power)), plot.budget));
});

for (const { key, budget } of plans) if (budget) test(`Was ${key} zwischen seinen Arealen baut, hält sein Budget`, (t) => {
  // Der Ring führt durch die Region: Was nicht nah heißt, sieht man auf einmal.
  const m = measure(key, regions.get(key)!, quarterOf(key)), far = Math.round(m.fixed + m.own), most = budget.triangles - budget.near;
  const text = `${check(key, m, budget)}, fern ${far} von ${most}, Lampen ${m.lamps} von ${budget.lamps}`;
  t.diagnostic(text);
  assert.ok(far <= most && m.lamps <= budget.lamps, text);
  // Was nicht nah ist, zeichnet auch das Fernbild. Es darf nicht wachsen, nur weil nah noch Platz ist.
  assert.ok(m.fixed + m.own <= budget.triangles - budget.near, `${text}, fern ${Math.round(m.fixed + m.own)} von ${budget.triangles - budget.near}`);
});

test('Alles lässt sich auch auf Englisch bauen', async () => {
  // Die Alphabete sind klein. Ein fehlendes Zeichen fiele sonst erst beim Heranfahren auf.
  const tool = (await import(new URL('../tools/sprache.mjs', import.meta.url).href)) as { wörterbücher(): Promise<readonly { texte: Texte }[]>; vereint(b: readonly { texte: Texte }[]): Texte };
  stelle('en', tool.vereint(await tool.wörterbücher()));
  for (const [id, scene] of [...regions].flatMap(([key, r]) => [[key, r] as const, ...Object.entries(r.districts)])) assert.doesNotThrow(() => measure(id, scene, 0), id);
  stelle('de');
});
