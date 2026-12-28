import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { network } from '../src/regions/network.ts';
import type { Vehicle } from '../src/sim/traffic.ts';
import { World } from '../src/sim/world.ts';
import { lanes } from '../src/world/layout.ts';

type Box = { x: number; z: number; dx: number; dz: number; l: number; w: number };
/** Abstand zweier Kästen, negativ: sie stecken ineinander */
const gap = (a: Box, b: Box): number => {
  const pts = (q: Box) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => [q.x + (q.dx * q.l * u!) / 2 - (q.dz * q.w * v!) / 2, q.z + (q.dz * q.l * u!) / 2 + (q.dx * q.w * v!) / 2] as const);
  const A = pts(a), B = pts(b);
  return Math.max(...([[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]] as const).map(([ax, az]) => {
    const pa = A.map(([x, z]) => x * ax + z * az), pb = B.map(([x, z]) => x * ax + z * az);
    return Math.max(Math.min(...pa) - Math.max(...pb), Math.min(...pb) - Math.max(...pa));
  }));
};
const boxes = (w: World, c: Vehicle): Box[] => {
  const p = w.traffic.pose(c, pose()), all = [{ x: p.x, z: p.z, dx: p.dx, dz: p.dz, l: c.body * 0.94, w: 1.5 }];
  if (c.len > c.body) {
    const q = w.traffic.point(c, c.len - 1.25, pose());
    all.push({ x: q.x, z: q.z, dx: q.dx, dz: q.dz, l: 2.4, w: 1.5 });
  }
  return all;
};
const DT = 1 / 20;
/** Die Fahrten selbst, damit der Test sie an beliebiger Stelle beginnen lassen kann */
type Fahrten = { farmer(c: Vehicle): Vehicle['script']; round(c: Vehicle, stops: readonly never[], first: number, rest: string): Vehicle['script'] };

test('In der Kehre am Rathaus stößt das Gespann an keinen Bus, egal wer wann ankommt', () => {
  const zufahrt = lanes.find((l) => l.edge.id === 'land/südost' && l.dir === 1)!, start = zufahrt.path.len - 50;
  let gewartet = 0;
  // So weit ist der Bus dem Gespann voraus, negativ: hinterher
  for (let vor = -40; vor <= 44; vor += 4) for (const pause of [false, true]) {
    if (Math.abs(vor) < 8) continue;
    const w = new World(network.lines[0]!.trains), T = w.traffic, F = T as unknown as Fahrten;
    w.weather.auto = false;
    w.weather.set(vor % 3 ? 'klar' : 'schnee', 1e9);
    w.hour = 12;
    const [d, rechts, links] = ['Distel', 'Rechtsherum', 'Linksherum'].map((n) => T.cars.find((c) => c.name.includes(n))!) as [Vehicle, Vehicle, Vehicle];
    const an = () => ({ lane: zufahrt, trail: [], route: [], parked: false, lat: 0, latGoal: 0, v: 0, stopAt: null });
    Object.assign(d, { ...an(), s: start, script: F.farmer(d) });
    Object.assign(rechts, { ...an(), s: start + vor, script: F.round(rechts, [], 0, 'macht Pause') });
    // Einmal steht auch der andere Bus schon in seiner Bucht.
    if (pause) Object.assign(links, { ...an(), ...links.home, latGoal: links.home.lat, parked: true, script: F.round(links, [], 0, 'macht Pause') });
    const still = new Map<Vehicle, number>();
    let da = false, wartet = false;
    for (let k = 0; k < 110 / DT; k++) {
      w.time += DT;
      w.weather.step(DT);
      T.step(DT);
      da ||= d.parked && d.lane.edge.id === 'land/kehre-südost';
      wartet ||= d.note.startsWith('wartet vor der Kehre');
      for (const c of [d, rechts, links]) {
        still.set(c, c.parked || c.v > 0.05 ? 0 : (still.get(c) ?? 0) + DT);
        assert.ok(still.get(c)! < 60, `Bus ${vor} voraus: ${c.name} steckt fest`);
      }
      const mein = boxes(w, d);
      for (const o of [rechts, links]) for (const y of boxes(w, o)) for (const x of mein)
        if (Math.hypot(x.x - y.x, x.z - y.z) < 8) assert.ok(gap(x, y) > 0.3, `Bus ${vor} voraus: ${o.name} und Distel nur ${gap(x, y).toFixed(2)} auseinander`);
    }
    assert.ok(da, `Bus ${vor} voraus: Distel kommt nie an`);
    if (wartet) gewartet++;
  }
  assert.ok(gewartet > 10, 'sonst prüft der Test den engen Fall nicht');
});
