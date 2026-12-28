import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import type { XZ } from '../src/core/path.ts';
import { lives } from '../src/regions/all-lives.ts';
import { plans } from '../src/regions/all-plans.ts';
import { plots } from '../src/regions/all-plots.ts';
import type { Bounds, Content, Plot, RegionPlan } from '../src/regions/contract.ts';
import { GLEIS } from '../src/regions/streichholzwald/kragenknopf/kragenknopf.ts';
import { AMTSWEG, PUNKTE } from '../src/regions/gipsgebirge/reissverschlussbahn/masse.ts';
import { kammerFest, kammerNah } from '../src/regions/gipsgebirge/salzstollen/kammer.ts';
import { STAND } from '../src/regions/buecherkuppen/papiermuehle/masse.ts';
import { buchtunnel } from '../src/regions/buecherkuppen/papiermuehle/tunnel.ts';
import { HOF } from '../src/regions/gipsgebirge/salzstollen/masse.ts';
import { stollen } from '../src/regions/gipsgebirge/salzstollen/stollen.ts';
import { raw, slots } from '../src/regions/map.ts';
import { network } from '../src/regions/network.ts';
import { Line } from '../src/sim/line.ts';
import { CONSISTS } from '../src/view/rolling/fleet.ts';
import { Geo } from '../src/view/geo.ts';
import { addRegion, type Base } from '../src/world/compose.ts';
import { GX, GZ, QUARTERS, heightAt, allHeights, houses, poi, quarterAt, quarterOf, railMain, roads, townHeightAt, walk } from '../src/world/layout.ts';
import { places, things } from '../src/world/places.ts';
import { boundsOf, distanceTo, landRoads, ring, type RegionKey } from '../src/world/table/index.ts';
import { SIEVE_PATH, ZIPPER } from '../src/world/table/shapes.ts';
import { townSum } from './town-sum.ts';

/** Platz neben der Gleismitte und neben der Straßenmitte, den kein Grundstück berühren darf */
const TRACK = 2.2, ROAD = 2.7;
/** Steht als einziges Areal auf fremdem Grund: zwischen Stadtgleis und Ring. */
const SEAM = 'streichholzwald/kragenknopf';
/** So weit dürfen Stege über Grundstück und Region hinausragen. */
const PIER = 15;
const inside = (l: readonly Bounds[], x: number, z: number, pad = 0.01) => l.some((b) => distanceTo(b, x, z) <= pad);

/** Alles, was an einer Liste von Grundstücken nicht stimmt */
function faults(list: readonly Plot[]): string[] {
  const out: string[] = [], seen = new Set<string>();
  const parts = list.flatMap((p) => p.ground.map((b) => [p, b] as const));
  for (const p of list) {
    if (seen.has(p.id)) out.push(`${p.id}: doppelt`);
    seen.add(p.id);
    const home = boundsOf(p.id.split('/')[0] as RegionKey);
    for (const b of p.ground) if (p.id !== SEAM && (b.x0 >= b.x1 || b.z0 >= b.z1 || b.x0 < home.x0 || b.x1 > home.x1 || b.z0 < home.z0 || b.z1 > home.z1)) out.push(`${p.id}: ragt aus der Region`);
    if (!QUARTERS.includes(p.power)) out.push(`${p.id}: Viertel ${p.power} gibt es nicht`);
  }
  parts.forEach(([p, a], i) => {
    for (const [q, b] of parts.slice(i + 1)) if (p !== q && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.01 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 0.01) out.push(`${p.id} und ${q.id} überlappen`);
    if (!p.ring) for (let k = 0; k < ring.n; k++) if (distanceTo(a, ring.xs[k]!, ring.zs[k]!) < TRACK) {
      out.push(`${p.id}: Ring bei ${ring.xs[k]!.toFixed(0)}, ${ring.zs[k]!.toFixed(0)}`);
      break;
    }
    // Die Stadt hat ihre Straßen schon, erst dahinter beginnen die Landstraßen.
    if (!p.id.startsWith('stadt/')) for (const { id, path, pencil } of landRoads) if (!pencil) for (let k = 0; k < path.n; k++) if (distanceTo(a, path.xs[k]!, path.zs[k]!) < ROAD) {
      out.push(`${p.id}: Straße ${id} bei ${path.xs[k]!.toFixed(0)}, ${path.zs[k]!.toFixed(0)}`);
      break;
    }
  });
  return out;
}
const move = (id: string, by: XZ): Plot[] => plots.map((p) => (p.id === id ? { ...p, ground: p.ground.map((b) => ({ x0: b.x0 + by[0], x1: b.x1 + by[0], z0: b.z0 + by[1], z1: b.z1 + by[1] })) } : p));
const base = (): Base => ({ houses: [...houses], walk: [], poi: {}, doorNode: [], decks: [] });
/** Kleine Probe-Region: ein Areal mit Haus, Steg und Weg zum Tor */
const sample = (district: Partial<Content> = {}): RegionPlan => ({
  key: 'harzmeer', places: [],
  plots: [{ id: 'harzmeer/probe', name: 'Probe', ground: [{ x0: 0, x1: 20, z0: 80, z1: 100 }], gates: { kai: [10, 82] }, power: 'Harzmeer', offers: [], budget: { triangles: 1, near: 1, moving: 1, calls: 1, lamps: 1, people: 1, ms: 1 } }],
  districts: { 'harzmeer/probe': {
    places: [], houses: [{ key: 'hütte', x: 10, z: 90, ry: 0, w: 4, d: 4, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn' }],
    decks: [{ area: { x: 10, z: 104, ry: 0, w: 2, d: 8 }, height: () => -5.4 }],
    walk: { nodes: { steg: [10, 100] }, links: [{ a: 'kai', b: 'steg', mid: [[14, 90]] }] }, ...district,
  } },
});

test('Grundstücke liegen in ihrer Region und frei von Nachbarn, Ring und Landstraßen', () => {
  assert.deepEqual(faults(plots), []);
  // Engste bekannte Stelle: die äußerste Leuchte der Ringelsiedlung
  assert.ok(ring.nearest(289, 36).d > TRACK + 0.5);
});

test('Die Prüfung der Grundstücke schlägt an', () => {
  assert.ok(faults(move('glutwinkel/glasblaeserei', [0, 12])).some((f) => f.includes('Ring')));
  assert.ok(faults(move('klemmenau/umspannwerk', [5, 0])).some((f) => f.includes('nordost')));
  assert.ok(faults(move('stadt/bahnhof', [0, 15])).some((f) => f.includes('überlappen')));
  assert.ok(faults(move('harzmeer/hafen', [0, -5])).some((f) => f.includes('Region')));
});

test('Pläne: jedes Areal hat Grundstück und Ort, alles Gebaute liegt darauf, Kennungen sind einmalig', () => {
  for (const [key, plan] of Object.entries(plans)) {
    assert.equal(plan.key, key);
    assert.deepEqual(Object.keys(plan.districts).sort(), plan.plots.map((p) => p.id).sort());
    for (const p of plan.plots) {
      const c = plan.districts[p.id]!, on = (what: string, x: number, z: number, pad?: number) => assert.ok(inside(p.ground, x, z, pad), `${p.id}: ${what} bei ${x}, ${z} liegt neben dem Grundstück`);
      assert.ok(c.places.length > 0, `${p.id} hat keinen Ort`);
      for (const q of c.places) on(q.id, q.at.x, q.at.z);
      for (const q of [...(c.blocks ?? []), ...(c.houses ?? [])]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const a = (u * q.w) / 2, b = (v * q.d) / 2;
        on('Bau', q.x + a * Math.cos(q.ry) + b * Math.sin(q.ry), q.z - a * Math.sin(q.ry) + b * Math.cos(q.ry), 0.3);
      }
      for (const [name, [x, z]] of Object.entries(c.walk?.nodes ?? {})) on(name, x, z, PIER);
      for (const d of c.decks ?? []) on('Steg', d.area.x, d.area.z, PIER);
    }
  }
  for (const list of [places, things]) assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  for (const p of places) assert.ok(slots.some((s) => s.id === p.region), `${p.id}: Region ${p.region} gibt es nicht`);
  for (const t of things) assert.ok(places.some((p) => p.id === t.place), `${t.id}: Ort ${t.place} gibt es nicht`);
});

test('Wo Areale stehen, liegt keine rohe Platte', () => {
  const buried = (bare: ReadonlySet<string>) => slots.filter((s) => plans[s.key] && bare.has(s.id)).map((s) => s.id);
  assert.deepEqual(buried(raw), []);
  assert.deepEqual(buried(new Set(['region:stadt'])), ['region:stadt'], 'die Prüfung schlägt an');
});

test('Wer einen Plan hat, wird auch gebaut, und umgekehrt', async () => {
  // Zwei Listen, weil Pläne ohne three auskommen müssen. scenes erst hier laden: Schilder brauchen eine Zeichenfläche.
  const source = readFileSync(new URL('../src/regions/all-views.ts', import.meta.url), 'utf8');
  const built = [...source.slice(source.indexOf('scenes:')).match(/\{([^}]*)\}/)![1]!.matchAll(/\w+/g)].map((m) => m[0]);
  assert.deepEqual(built.sort(), Object.keys(plans).sort());
  // Bewohner brauchen Häuser und Wege. Umgekehrt darf eine Region noch leer stehen.
  for (const [key, life] of Object.entries(lives)) assert.ok(plans[key as RegionKey] && life.key === key, `${key}: Bewohner ohne Plan`);
});

test('Eine Region setzt Häuser, Wege und Stege an, ohne die Stadt zu berühren', () => {
  const before = townSum(), to = base(), n = to.houses.length;
  addRegion(to, sample(), () => -6);
  const h = to.houses[n]!, poi = to.poi;
  assert.deepEqual([h.id, h.key, h.y, h.quarter], [n, 'harzmeer/hütte', -6, quarterOf('harzmeer')]);
  const way = to.walk[poi['harzmeer:kai']!]!.links.find((l) => l.to === poi['harzmeer/probe:steg'])!;
  assert.ok(Math.abs(way.len - (Math.hypot(4, 8) + Math.hypot(4, 10))) < 1e-9);
  assert.equal(to.walk[to.doorNode[n]!]!.links[0]!.to, poi['harzmeer/probe:steg']);
  assert.equal(to.decks.length, 1);
  assert.deepEqual(townSum(), before);
});

test('Falsche Namen und Häuser ohne Weg brechen mit Meldung ab', () => {
  assert.throws(() => addRegion(base(), sample({ walk: { nodes: {}, links: [{ a: 'kai', b: 'nirgends' }] } }), () => 0), /nirgends/);
  assert.throws(() => addRegion(base(), sample({ houses: [{ ...sample().districts['harzmeer/probe']!.houses![0]!, x: 60 }] }), () => 0), /keinen Weg/);
  const twice = base();
  addRegion(twice, sample(), () => 0);
  assert.throws(() => addRegion(twice, sample(), () => 0), /doppelt/);
});

test('Jede Region hat ihr eigenes Stromviertel', () => {
  const own = slots.filter((s) => s.key !== 'stadt').map((s) => quarterOf(s.key));
  assert.equal(new Set(own).size, 8);
  assert.ok(own.every((q) => q > 5));
  assert.equal(quarterAt(240, -20), quarterOf('klemmenau'));
  assert.equal(quarterAt(-12, 5), 2);
});

test('Aussehen und Länge der Ringzüge passen zusammen', () => {
  const of = { 'fahrzeug:express': CONSISTS['tellerrand-express'], 'fahrzeug:samstag': CONSISTS['langer-samstag'] };
  for (const t of network.lines[0]!.trains) assert.deepEqual(t.cars, of[t.id as keyof typeof of].map(([kind, len]) => [kind, len]), t.id);
});

test('Die Züge des Rings erreichen jeden Halt', () => {
  const [plan] = network.lines, line = new Line(plan!.path, plan!.stops, plan!.trains), seen = new Set<string>();
  for (const s of plan!.stops) assert.ok(plan!.path.nearest(...s.at).d < 1.5, s.place);
  for (let i = 0; i < 600 * 10; i++) {
    line.step(0.1);
    for (const v of line.vehicles) if (v.state === 'hält') for (const s of plan!.stops) {
      const o = line.path.at(v.s, { x: 0, y: 0, z: 0, dx: 1, dz: 0 });
      if (Math.hypot(o.x - s.at[0], o.z - s.at[1]) < 3) seen.add(s.place);
    }
  }
  assert.equal(seen.size, plan!.stops.length, [...seen].join(' '));
});

test('Fußwege zwischen den Regionen laufen auf keiner Straße der Stadt', () => {
  for (const { a, b, mid = [] } of network.paths) {
    const ends = [a, b].map((n) => walk[poi[n]!]), pts = [ends[0], ...mid.map(([x, z]) => ({ x, z })), ends[1]].filter((p) => p !== undefined);
    for (let i = 1; i < pts.length; i++) for (let k = 0; k <= 20; k++) {
      const p = pts[i - 1]!, q = pts[i]!, x = p.x + (q.x - p.x) * k / 20, z = p.z + (q.z - p.z) * k / 20;
      for (const r of roads) assert.ok(r.path.nearest(x, z).d > ROAD, `${a} nach ${b} läuft bei ${x.toFixed(0)}, ${z.toFixed(0)} auf ${r.id}`);
    }
  }
});

test('Das Gelände am Berg folgt der Reißverschlussbahn und dem Fußweg zum Wetteramt', () => {
  assert.deepEqual([ZIPPER, SIEVE_PATH], [PUNKTE, AMTSWEG]);
});

test('Am Kragenknopf passt die Halle zwischen Stadtgleis und Ring', () => {
  for (let i = 0; i < ring.n; i++) if (ring.xs[i]! > -130 && ring.xs[i]! < -110 && ring.zs[i]! > 6.8 && ring.zs[i]! < 23.2) {
    const gap = railMain.nearest(ring.xs[i]!, ring.zs[i]!).d;
    assert.ok(Math.abs(gap - 2 * GLEIS.x) < 0.15, `${gap} bei ${ring.zs[i]}`);
  }
});

test('Hinter der Kristallkammer ist Platz für die Ringzüge, auch wenn die Bruchwand noch steht', () => {
  const [X, , Z] = HOF, p = new Vector3(), corners = [new Vector3(), new Vector3(), new Vector3()] as const, g = new Geo();
  stollen.base(g);
  stollen.detail(g);
  kammerFest(g);
  kammerNah(g);
  for (const part of stollen.parts) g.at(part.at[0], part.at[1], part.at[2], 0, () => part.draw(g));
  const hits = new Set<string>();
  for (const part of g.parts) {
    const a = part.shape.getAttribute('position'), idx = part.shape.index, n = idx?.count ?? a.count;
    for (let i = 0; i < n; i += 3) {
      corners.forEach((c, k) => c.fromBufferAttribute(a, idx ? idx.getX(i + k) : i + k).applyMatrix4(part.at));
      const [A, B, C] = corners, m = Math.ceil(Math.max(A.distanceTo(B), A.distanceTo(C), B.distanceTo(C)) / 0.2) || 1;
      if (corners.every((c) => c.z > -8.9) || corners.every((c) => c.z < -11.2)) continue;
      for (let u = 0; u <= m; u++) for (let v = 0; u + v <= m; v++) {
        p.copy(A).multiplyScalar(1 - (u + v) / m).addScaledVector(B, u / m).addScaledVector(C, v / m);
        // Zwischen der schwarzen Fläche am Tunnelende und der im Portal sieht niemand hinein.
        // Die Wagen des Rings sind bis 0,86 je Seite breit und 2,92 hoch.
        if (p.y < 0.4 || p.y > 3 || Math.abs(p.x) > 14 || (Math.abs(p.x) > 8.7 && Math.abs(p.x) < 12.1)) continue;
        if (ring.nearest(X + p.x, Z + p.z).d < 0.9) hits.add(`${p.x.toFixed(1)} / ${p.y.toFixed(1)} / ${p.z.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual([...hits].slice(0, 5), []);
});

test('Im Buchtunnel streift kein Ringzug die Wände', () => {
  const { buchtunnel: TUNNEL } = STAND, foot = new Matrix4().makeRotationY(TUNNEL.ry).setPosition(TUNNEL.x, TUNNEL.y, TUNNEL.z), g = new Geo(), corners = [new Vector3(), new Vector3(), new Vector3()] as const, p = new Vector3(), hits = new Set<string>();
  buchtunnel.base(g);
  buchtunnel.detail(g);
  for (const part of g.parts) {
    const a = part.shape.getAttribute('position'), idx = part.shape.index, n = idx?.count ?? a.count;
    for (let i = 0; i < n; i += 3) {
      corners.forEach((c, k) => c.fromBufferAttribute(a, idx ? idx.getX(i + k) : i + k).applyMatrix4(part.at).applyMatrix4(foot));
      const [A, B, C] = corners, m = Math.ceil(Math.max(A.distanceTo(B), A.distanceTo(C), B.distanceTo(C)) / 0.2) || 1;
      for (let u = 0; u <= m; u++) for (let v = 0; u + v <= m; v++) {
        p.copy(A).multiplyScalar(1 - (u + v) / m).addScaledVector(B, u / m).addScaledVector(C, v / m);
        if (p.y > 0.4 && p.y < 3 && ring.nearest(p.x, p.z).d < 0.9) hits.add(`${p.x.toFixed(1)} / ${p.y.toFixed(1)} / ${p.z.toFixed(1)}`);
      }
    }
  }
  assert.deepEqual([...hits].slice(0, 5), []);
});

test('Das Gelände deckt den Tisch, und in der Stadt gilt ihr eigenes Raster', () => {
  const heights = allHeights();
  assert.equal(heights.length, GX * GZ);
  assert.ok(heights.every(Number.isFinite));
  for (let x = -119.7; x < 120; x += 7.3) for (let z = -74.7; z < 75; z += 6.1) assert.equal(heightAt(x, z), townHeightAt(x, z));
  assert.equal(heightAt(-380, 240), heightAt(-400, 260));
  // Am Rahmen des Rasters und an der Stadtgrenze springt die Abfrage nicht aus dem Feld.
  for (const [x, z] of [[380, 240], [-380, -240], [120, 75], [-120, -75]] as const) assert.ok(Number.isFinite(heightAt(x, z)));
});
