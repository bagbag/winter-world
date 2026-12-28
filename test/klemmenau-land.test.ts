import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Block } from '../src/regions/contract.ts';
import { BEET, BEINE, BÄUME, GÄRTEN, KANTE, LINKS, PLATZ, RECHTS, STEIGE, STEIGLEUCHTEN, UNTERSTAND, WEGLEUCHTEN } from '../src/regions/klemmenau/land/lage.ts';
import { blocks } from '../src/regions/klemmenau/land/plan.ts';
import { klotz, punkt } from '../src/regions/klemmenau/lage.ts';
import { plan } from '../src/regions/klemmenau/plan.ts';
import { FERNLEITUNG, HAUPTTURM, LEUCHTEN, ORTSLEITUNG } from '../src/regions/klemmenau/umspannwerk/lage.ts';
import { network } from '../src/regions/network.ts';
import { trips } from '../src/regions/reisen.ts';
import { Line } from '../src/sim/line.ts';
import { built } from '../src/sim/meet.ts';
import { World } from '../src/sim/world.ts';
import { landTrees } from '../src/view/table/landscape.ts';
import { floorAt, houses, poi, walk } from '../src/world/layout.ts';
import { chips } from '../src/world/table/places.ts';
import { landRoads, ring, ringGates } from '../src/world/table/index.ts';

type Ding = { readonly name: string; readonly b: Block };
/** Alles, was zwischen den Arealen neu steht, mit seiner Grundfläche. Bei Bäumen zählt der Stamm samt unteren Zweigen. */
const dinge: Ding[] = [
  ...blocks.map((b, i) => ({ name: `Bau ${i}`, b })), ...BÄUME.map((b) => ({ name: `Baum ${b.x}/${b.z}`, b: klotz({ ...b, ry: 0 }, 0, 0, b.s * 1.7, b.s * 1.7, b.s * 4.5) })),
  ...[...WEGLEUCHTEN, ...STEIGLEUCHTEN].map((o) => ({ name: `Leuchte ${o.x.toFixed(1)}/${o.z.toFixed(1)}`, b: klotz(o, 0, 0, 0.7, 0.5, 4) })),
  ...GÄRTEN.flatMap((o) => [...o.bögen.map(([a, c]) => klotz(o, (a + c) / 2, BEET, c - a, 0.1, 0.5)), ...([[o.links, LINKS], [o.rechts, RECHTS]] as const).flatMap(([was, x]) => (was ? [klotz(o, x, PLATZ[was][0], PLATZ[was][1], PLATZ[was][2], 1.5)] : []))].map((b) => ({ name: `Garten ${o.nr}`, b }))),
];
/** Abstand eines Punkts von einer Grundfläche, 0 innen */
const weg = ({ x, z, ry, w, d }: Pick<Block, 'x' | 'z' | 'ry' | 'w' | 'd'>, px: number, pz: number): number => {
  const a = (px - x) * Math.cos(ry) - (pz - z) * Math.sin(ry), b = (px - x) * Math.sin(ry) + (pz - z) * Math.cos(ry);
  return Math.hypot(Math.max(0, Math.abs(a) - w / 2), Math.max(0, Math.abs(b) - d / 2));
};
const strecke = ([ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): (readonly [number, number])[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
  return Array.from({ length: n + 1 }, (_, i) => [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n] as const);
};
const hier = (x: number, z: number): boolean => x > 120 && x < 380 && z > -75 && z < 75;

test('Nichts steht auf Wegen, Straßen oder dem Ring', () => {
  const zuNah: string[] = [];
  const wege = walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).flatMap((b, i) => strecke(l.pts[i]!, b)))).filter(([x, z]) => hier(x, z));
  // Die Bauten aus dem Plan prüft abstand.test.ts, hier folgt, was in keinem Plan steht.
  for (const { name, b } of dinge.slice(blocks.length)) {
    const w = wege.find(([x, z]) => weg(b, x, z) < 0.65);
    if (w) zuNah.push(`${name}: Weg bei ${w[0].toFixed(1)}/${w[1].toFixed(1)}, Bau bei ${b.x.toFixed(1)}/${b.z.toFixed(1)}`);
    for (const { path, id } of landRoads) for (let i = 0; i < path.n; i++) if (weg(b, path.xs[i]!, path.zs[i]!) < 2.7) { zuNah.push(`${name}: Straße ${id}`); break; }
    for (let i = 0; i < ring.n; i++) if (weg(b, ring.xs[i]!, ring.zs[i]!) < 2) { zuNah.push(`${name}: Ring`); break; }
  }
  for (const s of STEIGE) for (let i = 0; i < ring.n; i++) assert.ok(weg(s, ring.xs[i]!, ring.zs[i]!) > 1.2, 'Bahnsteig ragt in den Zug');
  assert.deepEqual(zuNah, []);
});

test('Nichts steckt in Bauten, Bäumen, Leitungen oder auf Plätzen von Bewohnern', () => {
  const zuNah: string[] = [];
  const fremd: (Pick<Block, 'x' | 'z' | 'ry' | 'w' | 'd'>)[] = [...Object.values(plan.districts).flatMap((d) => d.blocks ?? []), ...houses.filter((h) => h.key.startsWith('klemmenau/')), ...LEUCHTEN.map((o) => klotz(o, 0, 0, 0.6, 0.5, 4))];
  const wald = landTrees(0).filter((t) => hier(t.x, t.z));
  const ecken = ({ x, z, ry, w, d }: Pick<Block, 'x' | 'z' | 'ry' | 'w' | 'd'>) => [-1, 0, 1].flatMap((u) => [-1, 0, 1].map((v) => [x + (u * w / 2) * Math.cos(ry) + (v * d / 2) * Math.sin(ry), z - (u * w / 2) * Math.sin(ry) + (v * d / 2) * Math.cos(ry)] as const));
  const berührt = (a: Ding['b'], b: Parameters<typeof ecken>[0]) => ecken(a).some(([x, z]) => weg(b, x, z) < 0.04) || ecken(b).some(([x, z]) => weg(a, x, z) < 0.04);
  const w = new World(), plätze = [...w.people.visits.rooms.values()].flatMap((r) => (typeof r.offer.room === 'number' ? [] : r.offer.room).flatMap((s) => [s.at, ...(s.via ?? [])])).filter(([x, z]) => hier(x, z));
  assert.ok(plätze.length > 20 && wald.length > 50);
  const drähte = [[HAUPTTURM, ...FERNLEITUNG], ORTSLEITUNG].flatMap((m) => m.slice(1).flatMap((b, i) => strecke([m[i]!.x, m[i]!.z], [b.x, b.z])));
  dinge.forEach(({ name, b }, i) => {
    const uhr = b.w > 15;
    if (fremd.some((f) => berührt(b, f))) zuNah.push(`${name}: Bau`);
    if (!uhr && chips.some(([x, z, cw, cd]) => [[cw, cd], [cw - 1.8, cd + 4]].some(([breit, tief]) => berührt(b, { x, z, ry: 0, w: breit!, d: tief! })))) zuNah.push(`${name}: Chip`);
    if (wald.some((t) => weg(b, t.x, t.z) < t.s * 0.8)) zuNah.push(`${name}: Wald`);
    if (i >= blocks.length && plätze.some(([x, z]) => weg(b, x, z) < 0.35)) zuNah.push(`${name}: Platz`);
    if (b.top > 3.6 && drähte.some(([x, z]) => weg(b, x, z) < 1)) zuNah.push(`${name}: Leitung`);
    for (const q of dinge.slice(i + 1)) if (berührt(b, q.b)) zuNah.push(`${name} und ${q.name}`);
  });
  assert.deepEqual(zuNah, []);
});

test('Reisende kommen frei auf den Bahnsteig und warten dort', () => {
  // Wie in sim/travel.ts: am vierten Wagen, 2,7 neben der Gleismitte, einsteigen bei 1,7
  const halt = trips.flatMap((t) => [t.from, t.to]).find((h) => h.place === 'ort:klemmenau')!, l = network.lines[0]!, line = new Line(l.path, l.stops, l.trains);
  const [sx, sz] = l.stops.find((q) => q.place === halt.place)!.at, v = line.vehicles[0]!, o = line.carPose(v, 3, { x: 0, y: 0, z: 0, dx: 0, dz: 0, dy: 0 }, l.path.nearest(sx, sz).s - v.s);
  const n = walk[poi[halt.node]!]!, seite = Math.sign((n.x - o.x) * -o.dz + (n.z - o.z) * o.dx);
  // Stützen der Wartehalle und Leuchten stehen nicht unter den Grundflächen, an denen Leute abprallen.
  const pfosten = [...[-1.5, -0.5, 0.5, 1.5].flatMap((x) => [-BEINE, BEINE].map((z) => punkt(UNTERSTAND, x, z))), ...STEIGLEUCHTEN.map((q) => [q.x, q.z] as const)];
  // Antrieb der Schranke und Andreaskreuz, 1,05 daneben (`gatePost` in view/rolling/trackwork.ts)
  const tor = ringGates.find((c) => c.half < 2 && Math.hypot(c.x - n.x, c.z - n.z) < 10)!;
  for (const s of [1, -1]) {
    const q = { x: tor.x - (tor.dx * 2.9 + tor.dz * tor.half) * s, z: tor.z - (tor.dz * 2.9 - tor.dx * tor.half) * s, ry: Math.atan2(tor.dx, tor.dz) + (s > 0 ? Math.PI : 0) };
    pfosten.push(punkt(q, 0, 0), punkt(q, 1.05, 0));
  }
  for (const platz of trips.map((_, i) => (i - (trips.length - 1) / 2) * 0.8)) {
    const bei = (k: number) => [o.x - o.dz * seite * k + o.dx * platz, o.z + o.dx * seite * k + o.dz * platz] as const;
    const weg = [[n.x, n.z] as const, ...(halt.via ?? []), bei(2.7), bei(1.7)];
    assert.ok(Math.abs(floorAt(...bei(2.7)) - KANTE) < 0.01, `Boden am Warteplatz ${bei(2.7)}`);
    for (const [x, z] of weg.slice(1).flatMap((b, i) => strecke(weg[i]!, b))) {
      assert.ok(!built(x, z, 0.15), `Bau bei ${x}/${z}`);
      const eng = Math.min(...pfosten.map(([a, b]) => Math.hypot(x - a, z - b)));
      assert.ok(eng > 0.3, `Pfosten nur ${eng.toFixed(2)} neben ${x.toFixed(1)}/${z.toFixed(1)}`);
    }
  }
});
