import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOX, keepClear } from '../src/view/flora/keep.ts';
import { FLORA, SPECIES, buildUndergrowth, spread } from '../src/view/flora/spread.ts';
import { Geo } from '../src/view/geo.ts';
import { buildWinter } from '../src/view/winter/town.ts';
import { ROAD_HALF, WALK_EDGE, houses, inRect, railMain, railTown, roads, tunnels, walk } from '../src/world/layout.ts';

const sight = { eye: [-58, 6.5, 45], look: [-67.5, 1.4, 34] } as const;
const keep = keepClear([sight]), w = spread(keep);
const all = [...w.trees, ...w.rocks, ...w.bushes, ...w.stumps, ...w.logs, ...w.reeds, ...w.puddles];

test('Bewuchs ist bei jedem Start gleich', () => {
  assert.deepEqual(spread(keepClear([sight])), w);
  assert.ok(w.trees.length > 800 && w.trees.length < 1600);
});

test('Nichts wächst auf Wegen, Gleisen, Häusern oder vor dem Fuchs', () => {
  for (const { x, z } of all) {
    for (const r of roads) assert.ok(r.path.nearest(x, z).d > (r.walks ? WALK_EDGE : ROAD_HALF), `Straße ${r.id} bei ${x}, ${z}`);
    const m = railMain.nearest(x, z);
    assert.ok(m.d > 1.7 || tunnels.some(([a, b]) => m.s > a && m.s < b), `Gleis bei ${x}, ${z}`);
    assert.ok(railTown.nearest(x, z).d > 1.7);
    assert.ok(!houses.some((h) => inRect(h, x, z, 0.2) || Math.hypot(x - h.door[0], z - h.door[1]) < 1), `Haus bei ${x}, ${z}`);
    assert.ok(!FOX.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.5), `Fuchs bei ${x}, ${z}`);
    for (const n of walk) for (const l of n.links) for (const p of l.pts) assert.ok(Math.hypot(p[0] - x, p[1] - z) > 0.45, `Weg bei ${x}, ${z}`);
  }
  for (const t of w.trees) assert.ok(Math.hypot(t.x - sight.eye[0], t.z - sight.eye[2]) > 1.6, 'Baum vor der Kamera');
});

test('Jede Art hat drei Feinheiten mit gleichem Umriss und sinkendem Aufwand', () => {
  for (const n of SPECIES) {
    const [a, b, c] = ([0, 1, 2] as const).map((l) => {
      const g = new Geo();
      FLORA[n](g, l);
      const q = g.build();
      q.computeBoundingBox();
      return { tri: q.getAttribute('position').count / 3, top: q.boundingBox!.max.y };
    });
    assert.ok(a!.tri > b!.tri * 1.4 && b!.tri > c!.tri * 1.4 && c!.tri <= 100, `${n}: ${a!.tri}, ${b!.tri}, ${c!.tri}`);
    assert.ok(Math.abs(a!.top - c!.top) < 0.8 && Math.abs(a!.top - 4.4) < 0.3, `${n}: Höhe ${a!.top} und ${c!.top}`);
  }
});

test('Boden und Unterholz bestehen aus gültigen Dreiecken', () => {
  for (const build of [(b: Geo, n: Geo) => buildUndergrowth(w, b, n), (b: Geo, n: Geo) => void buildWinter(keep, w, b, n)]) {
    const base = new Geo(), near = new Geo();
    build(base, near);
    for (const g of [base, near]) {
      const p = g.build().getAttribute('position').array;
      assert.ok(p.length > 0 && p.every(Number.isFinite));
    }
  }
});
