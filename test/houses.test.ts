import assert from 'node:assert/strict';
import { test } from 'node:test';
import { houses as homes, roads, walk, type House } from '../src/world/layout.ts';
import { Geo } from '../src/view/geo.ts';
import { drawHouse, shellOf, type Shell, type Sinks } from '../src/view/houses/index.ts';
import { townSite } from '../src/view/houses/site.ts';
import { TOWN } from '../src/view/houses/town.ts';
import { clockwork } from '../src/view/houses/uhrenladen.ts';
import { plantTrees } from '../src/view/nature.ts';

const site = townSite(plantTrees());
// Häuser mit eigener Hülle zeichnet ihr Areal, nicht dieser Baukasten.
const houses = homes.filter((h) => !h.shell);
const draw = (h: Shell, where = site) => {
  const o: Sinks = { form: new Geo(), trim: new Geo(), near: new Geo(), wins: [], smokes: [], leaves: [], boards: [], clockwork: clockwork() };
  drawHouse(h, where, o, TOWN[h.id]);
  return { ...o, pts: (['form', 'trim', 'near'] as const).flatMap((k) => { const a = o[k].build().getAttribute('position').array; return Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!] as const); }) };
};
const all = houses.map((h) => ({ h, d: draw(h) }));
const local = (h: House, x: number, z: number) => {
  const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = x - h.x, dz = z - h.z;
  return [dx * c - dz * s, dx * s + dz * c] as const;
};

test('jedes Haus hat Tür, Fenster und außer dem Klub genau einen Rauchabzug', () => {
  for (const { h, d } of all) {
    assert.ok(d.leaves.length > 0 && d.wins.length > 5, h.role + h.id);
    assert.equal(d.smokes.length, h.role === 'club' ? 0 : 1);
    assert.ok(d.pts.every((p) => p.every(Number.isFinite)));
    for (const w of d.wins) assert.ok(w.house === h.id && w.q === h.quarter && Math.abs(w.m.determinant() - 1) < 1e-6);
  }
});

test('gleiche Daten ergeben dasselbe Haus', () => {
  for (const i of [0, 13, 29]) assert.deepEqual(draw(houses[i]!).pts, all[i]!.d.pts);
});

test('Gehwege und Hauswege bleiben in Körperhöhe frei', () => {
  const segs = walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).map((b, i) => [l.pts[i]!, b] as const)));
  for (const { h, d } of all) {
    const mine = segs.filter(([a]) => Math.hypot(a[0] - h.x, a[1] - h.z) < 12), hit: string[] = [], seen = new Set<string>();
    for (const [x, y, z] of d.pts) {
      if (y < h.y + 0.25 || y > h.y + 1.45) continue;
      const [lx, lz] = local(h, x, z);
      // Die Grundfläche selbst prüft schon der Lageplan; hier zählt, was darüber hinausragt
      if (Math.abs(lx) < h.w / 2 + 0.1 && Math.abs(lz) < h.d / 2 + 0.1) continue;
      const spot = `${x.toFixed(1)}/${z.toFixed(1)}`;
      if (seen.has(spot)) continue;
      seen.add(spot);
      for (const [a, b] of mine) {
        const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < 0.3) hit.push(`${lx.toFixed(2)}/${(y - h.y).toFixed(2)}/${(lz - h.d / 2).toFixed(2)}`);
      }
      if (roads.some((r) => Math.abs(r.path.nearest(x, z).d) < 2.9)) hit.push('Straße');
    }
    assert.deepEqual([...new Set(hit)].slice(0, 4), [], `Haus ${h.id}`);
  }
});

test('der Platz für Päckchen und der Arbeitsplatz des Bäckers bleiben frei', () => {
  for (const { h, d } of all)
    for (const [x, y, z] of d.pts) {
      const [lx, lz] = local(h, x, z), v = lz - h.d / 2;
      if (y > h.y + 0.16 && y < h.y + 0.6 && v > 0.2 && v < 0.5) assert.ok(lx < 0.42 || lx > 0.82 || h.role === 'schule', `Haus ${h.id}: ${lx.toFixed(2)}`);
      if (h.role === 'bäckerei' && y > h.y + 0.1 && y < h.y + 1.45) assert.ok(Math.hypot(lx - 1.5, v - 1.2) > 0.4);
    }
});

test('kein Haus ist höher als ein altes mit gleicher Grundfläche, und der Klub bleibt oben offen', () => {
  for (const { h, d } of all) {
    const top = Math.max(...d.form.build().getAttribute('position').array.filter((_, i) => i % 3 === 1));
    // Früher: Wand 0,45 über den Stockwerken, First bei 0,62 der Spannweite, Schornstein 0,82 darüber
    const before = h.floors * 2 + 0.45 + 0.62 * Math.max(h.w, h.d) + 0.82;
    assert.ok(top < h.y + before + 0.5, `Haus ${h.id}: ${(top - h.y).toFixed(2)} statt ${before.toFixed(2)}`);
    if (h.role === 'club') assert.ok(!d.pts.some(([x, y, z]) => { const [a, b] = local(h, x, z); return y > h.y + 2.35 && Math.abs(a) < h.w / 2 - 0.35 && Math.abs(b) < h.d / 2 - 0.35; }));
  }
});

test('ein Hausplan einer Region lässt sich auf schrägem Boden zeichnen', () => {
  for (const style of ['fachwerk', 'putz', 'backstein', 'holz'] as const) {
    const h = shellOf({ key: 'mühle-' + style, x: 300, z: -150, ry: 0.7, w: 6, d: 5.4, floors: 2, style, hue: 0.4, roof: 0.2, gable: style !== 'holz', role: 'wohn' }, 51, 4, 5);
    const d = draw(h, { ground: (x) => 4 + (x - 300) * 0.1, use: () => 'frei' });
    assert.ok(Math.min(...d.pts.map((p) => p[1])) < 3.7 && d.wins.every((w) => w.house === 51));
  }
});
