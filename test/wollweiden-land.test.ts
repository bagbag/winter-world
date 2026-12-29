import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Block } from '../src/regions/contract.ts';
import { BEETE, DACH, HALS, HALTSCHILD, HÜGEL, KANTE, LEUCHTEN, STEIG, STUTZEN, type Fuß } from '../src/regions/wollweiden/land/lage.ts';
import { blocks } from '../src/regions/wollweiden/land/plan.ts';
import { amTisch, haut } from '../src/regions/wollweiden/land/wolle.ts';
import { plan } from '../src/regions/wollweiden/plan.ts';
import { SCARF_PATH } from '../src/regions/wollweiden/spinnerei/index.ts';
import { FADEN_WEG } from '../src/regions/wollweiden/build.ts';
import { Path, spline } from '../src/core/path.ts';
import { network } from '../src/regions/network.ts';
import { trips } from '../src/regions/reisen.ts';
import { Line } from '../src/sim/line.ts';
import { built } from '../src/sim/meet.ts';
import { World } from '../src/sim/world.ts';
import { Sight } from '../src/view/camera/sight.ts';
import { blockSolid, cityTerrain } from '../src/view/camera/solids.ts';
import { landTrees } from '../src/view/table/landscape.ts';
import { floorAt, heightAt, houses, poi, walk } from '../src/world/layout.ts';
import { landRoads, ring } from '../src/world/table/index.ts';
import { CREEK } from '../src/world/table/shapes.ts';

type Ding = { readonly name: string; readonly b: Block };
const klotz = ({ x, z, ry }: Fuß, w: number, d: number, top: number): Block => ({ x, z, ry, w, d, top, solid: true });
/** Alles, was zwischen den Arealen neu steht, mit seiner Grundfläche */
const dinge: Ding[] = [
  ...blocks.map((b, i) => ({ name: `Bau ${i}`, b })), ...LEUCHTEN.map((o) => ({ name: `Leuchte ${o.x}/${o.z}`, b: klotz(o, 0.4, 0.4, 3) })), ...BEETE.map((o) => ({ name: `Beet ${o.x}/${o.z}`, b: klotz(o, 1.8, 1.2, 1) })),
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
const hier = (x: number, z: number): boolean => x > -380 && x < -135 && z > 75 && z < 240;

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
  for (let i = 0; i < ring.n; i++) assert.ok(weg(STEIG, ring.xs[i]!, ring.zs[i]!) > 1.4, 'Bahnsteig ragt in den Zug');
  for (const { name, b } of dinge) if (CREEK.slice(1).some((q, i) => strecke(CREEK[i]!, q).some(([x, z]) => weg(b, x, z) < 4))) zuNah.push(`${name}: Bach`);
  assert.deepEqual(zuNah, []);
});

test('Nichts steckt in Bauten, Bäumen oder auf Plätzen von Bewohnern', () => {
  const zuNah: string[] = [];
  const fremd = [...Object.values(plan.districts).flatMap((d) => d.blocks ?? []), ...(plan.blocks ?? []).filter((b) => !blocks.includes(b)), ...houses.filter((h) => h.key.startsWith('wollweiden/'))];
  const wald = landTrees(0).filter((t) => hier(t.x, t.z));
  const ecken = ({ x, z, ry, w, d }: Pick<Block, 'x' | 'z' | 'ry' | 'w' | 'd'>) => [-1, 0, 1].flatMap((u) => [-1, 0, 1].map((v) => [x + (u * w / 2) * Math.cos(ry) + (v * d / 2) * Math.sin(ry), z - (u * w / 2) * Math.sin(ry) + (v * d / 2) * Math.cos(ry)] as const));
  const berührt = (a: Ding['b'], b: Parameters<typeof ecken>[0]) => ecken(a).some(([x, z]) => weg(b, x, z) < 0.04) || ecken(b).some(([x, z]) => weg(a, x, z) < 0.04);
  const w = new World(), plätze = [...w.people.visits.rooms.values()].flatMap((r) => (typeof r.offer.room === 'number' ? [] : r.offer.room).flatMap((s) => [s.at, ...(s.via ?? [])])).filter(([x, z]) => hier(x, z));
  assert.ok(plätze.length > 20 && wald.length > 20);
  // Leib und Kopf des großen Schafs gehen ineinander über.
  const rumpf = (b: Block): boolean => Math.hypot(b.x - HÜGEL.x, b.z - HÜGEL.z) < HALS + 2.1;
  dinge.forEach(({ name, b }, i) => {
    if (fremd.some((f) => berührt(b, f))) zuNah.push(`${name}: Bau`);
    if (wald.some((t) => weg(b, t.x, t.z) < t.s * 0.8)) zuNah.push(`${name}: Wald`);
    if (i >= blocks.length && plätze.some(([x, z]) => weg(b, x, z) < 0.35)) zuNah.push(`${name}: Platz`);
    for (const q of dinge.slice(i + 1)) if (berührt(b, q.b) && !(rumpf(b) && rumpf(q.b))) zuNah.push(`${name} und ${q.name}`);
  });
  assert.deepEqual(zuNah, []);
});

test('Der lange Schal hat Platz bis zum Zug', () => {
  const eng = [...dinge.map(({ name, b }) => ({ name, b })), { name: 'Bahnsteig', b: klotz(STEIG, STEIG.w, STEIG.d, KANTE) }].filter(({ b }) => SCARF_PATH.slice(1).some((q, i) => strecke(SCARF_PATH[i]!, q).some(([x, z]) => weg(b, x, z) < 0.55 + 1.5)));
  assert.deepEqual(eng.map((q) => q.name), []);
});

test('Am Halt steht der Mehlwagen unter der Schütte und der letzte Wagen am Bahnsteig', () => {
  const l = network.lines[0]!, line = new Line(l.path, l.stops, l.trains), [sx, sz] = l.stops.find((q) => q.place === 'ort:masche')!.at, s = l.path.nearest(sx, sz).s;
  const wagen = (zug: string, i: number) => { const v = line.vehicles.find((q) => q.id === zug)!; return line.carPose(v, i, { x: 0, y: 0, z: 0, dx: 0, dz: 0, dy: 0 }, s - v.s); };
  const mehl = wagen('fahrzeug:samstag', 4), letzter = wagen('fahrzeug:express', 3);
  assert.ok(Math.hypot(mehl.x - STUTZEN[0], mehl.z - STUTZEN[1]) < 0.1, `Mehlwagen bei ${mehl.x}/${mehl.z}`);
  // Wie in sim/travel.ts: 2,7 neben der Gleismitte warten, bei 1,7 einsteigen
  const n = walk[poi['wollweiden:steig']!]!, stützen = [DACH, HALTSCHILD, ...LEUCHTEN];
  for (const platz of trips.map((_, i) => (i - (trips.length - 1) / 2) * 0.8)) {
    const x = letzter.x + platz, bei = [x, letzter.z + 2.7] as const;
    assert.ok(Math.abs(floorAt(...bei) - KANTE) < 0.01, `Boden am Warteplatz ${bei}`);
    for (const [a, b] of [[n.x, n.z] as const, bei, [x, letzter.z + 1.7] as const].slice(1).flatMap((q, i, alle) => strecke(i ? alle[i - 1]! : [n.x, n.z], q))) assert.ok(!built(a, b, 0.15) && stützen.every((q) => Math.hypot(q.x - a, q.z - b) > 0.5), `Im Weg bei ${a}/${b}`);
  }
});

test('Der Weg zum hohen Hügel läuft neben dem roten Faden, nicht darauf', () => {
  // Am Weidetor selbst liegt der Faden quer vor allen Wegen.
  const faden = new Path(spline(FADEN_WEG)), n = walk[poi['wollweiden:weidetor']!]!, l = n.links.find((q) => q.to === poi['wollweiden:hügelblick'])!;
  for (const [x, z] of l.pts.slice(1).flatMap((b, i) => strecke(l.pts[i]!, b)).filter(([x, z]) => Math.hypot(x - n.x, z - n.z) > 3)) assert.ok(faden.nearest(x, z).d > 0.8 + 0.3, `Faden bei ${x.toFixed(1)}/${z.toFixed(1)}`);
});

test('Die Kamera kennt die ganze Wolle des hohen Hügels: Nirgends schaut sie aus seinen Klötzen', () => {
  const sight = new Sight(cityTerrain, blocks.map(blockSolid)), frei: string[] = [];
  for (let i = 0; i < 48; i++) for (let j = 0; j < 32; j++) {
    const [x, y, z] = amTisch(...haut(i / 48, j / 32));
    if (y > heightAt(x, z) && !sight.crowded(x, y, z, 0, -Infinity)) frei.push([x, y, z].map((v) => v.toFixed(1)).join('/'));
  }
  assert.deepEqual(frei, []);
});
