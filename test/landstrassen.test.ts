import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';
import { BUS_DWELL, PARKING, busStops, landPaths, type Vehicle } from '../src/sim/traffic.ts';
import { heightAt, lanes, railLake, railFront, railTown, roadsAcross } from '../src/world/layout.ts';
import { wayDist } from '../src/world/walkway.ts';
import { landRoads, ring } from '../src/world/table/index.ts';

const DT = 1 / 20;
/** Welt ohne Bewohner: Hier geht es nur um Straßen und Schienen. */
const world = () => {
  const w = new World(network.lines[0]!.trains);
  w.weather.auto = false;
  return w;
};
function run(w: World, seconds: number, each: (t: number) => void): void {
  for (let k = 0; k < seconds / DT; k++) {
    w.time += DT;
    w.hour = (w.hour + (DT * 24) / 660) % 24;
    w.weather.step(DT);
    w.power.step(DT);
    w.rail.step(DT);
    w.ring.step(DT, false, (i) => w.traffic.onCrossing(w.rail.crossings.length + i));
    w.traffic.step(DT);
    each(k * DT);
  }
}
const o = pose(), q = { ...pose(), dy: 0 };
/** Mittellinie eines Fahrzeugs samt Anhänger */
const spine = (w: World, c: Vehicle): [number, number][] => Array.from({ length: Math.ceil(c.len / 0.6) + 1 }, (_, i, l = Math.ceil(c.len / 0.6)) => (w.traffic.point(c, (c.len * i) / l, o), [o.x, o.z]));
/** Nah genug, um sich zu berühren */
const nah = (a: [number, number][], b: [number, number][]): boolean => Math.hypot(a[0]![0] - b[0]![0], a[0]![1] - b[0]![1]) < 14;
const own = (w: World): Vehicle[] => w.traffic.cars.filter((c) => /Lawine|Distel|Postbus/.test(c.name));

for (const [name, setup] of [
  ['bei klarem Wetter', (w: World) => w.weather.set('klar', 1e9)],
  ['bei Schneefall', (w: World) => w.weather.set('schnee', 1e9)],
  ['bei Stromausfall und Zeitsprung', (w: World) => { for (let k = 0; k < w.power.failed.length; k++) w.power.failed[k] = true; w.hour = 3; }],
] as const)
  test(`Landstraßen ${name}: alle kommen an, niemand steht im Zug, im Vordermann oder neben der Straße`, () => {
    const w = world(), cars = own(w), seen = new Map(cars.map((c) => [c, new Set<string>()])), still = new Map<Vehicle, number>(), was = new Map<Vehicle, [number, number]>(), waited = new Set<string>();
    setup(w);
    run(w, 1300, (t) => {
      if (Math.abs(t - 90) < DT / 2) w.power.failed.fill(false);
      const full = Math.round(t / DT) % 5 === 0, lines = new Map(w.traffic.cars.map((c) => [c, full ? spine(w, c) : [(w.traffic.point(c, 0, o), [o.x, o.z] as [number, number])]]));
      for (const c of w.traffic.cars) {
        const at = lines.get(c)!, [x, z] = at[0]!, before = was.get(c);
        if (before) assert.ok(Math.hypot(x - before[0], z - before[1]) < 1.2 * DT * c.vmax * 2 + 0.12, `${c.name} springt bei ${x.toFixed(1)}, ${z.toFixed(1)}`);
        was.set(c, [x, z]);
        // In der Stadt halten Zustellerinnen und Volta zum Arbeiten, dahinter wartet man.
        const waits = c.parked || !cars.includes(c) || c.v > 0.05 || (c.tour?.timer ?? -1) >= 0;
        still.set(c, waits ? 0 : (still.get(c) ?? 0) + DT);
        assert.ok(still.get(c)! < 90, `${c.name} steht seit 90 s bei ${x.toFixed(0)}, ${z.toFixed(0)} (${c.note}), t=${t.toFixed(0)}`);
        if (!c.parked && c.v < 0.05) for (const g of c.lane.crossings) {
          assert.ok(c.s < g.s - 1.8 || c.s - c.len > g.s + 1.8, `${c.name} bleibt auf dem Gleis stehen, t=${t.toFixed(0)}`);
          if (g.i >= 3 && c.s < g.s && g.s - c.s < 17 && w.gates[g.i]!.closed) waited.add(`${c.name} ${g.i}`);
        }
        if (c.parked || !full) continue;
        for (const other of w.traffic.cars) if (other.id > c.id && !other.parked && nah(at, lines.get(other)!)) for (const [a, b] of at) for (const [u, v] of lines.get(other)!) assert.ok(Math.hypot(a - u, b - v) > 1.3, `${c.name} und ${other.name} berühren sich bei ${a.toFixed(1)}, ${b.toFixed(1)}, t=${t.toFixed(0)}`);
      }
      if (!full) return;
      for (const c of cars) {
        if (c.tour) seen.get(c)!.add(c.tour.timer >= 0 ? c.tour.stop.name : '');
        if (c.kind === 'traktor') seen.get(c)!.add(c.fill > 0.5 ? 'voll' : 'leer');
        w.traffic.pose(c, q);
        if (c.lane.land) assert.ok(Math.abs(q.y - heightAt(q.x, q.z)) < 0.35, `${c.name} schwebt bei ${q.x.toFixed(0)}, ${q.z.toFixed(0)}`);
      }
      // Kein Wagen eines Zugs in einem Auto
      const train: [number, number][] = [];
      for (const { line, v } of w.ring.trains) v.cars.forEach((c, i) => { line.carPose(v, i, q); for (const d of [-0.4, -0.2, 0, 0.2, 0.4]) train.push([q.x + q.dx * d * c.len, q.z + q.dz * d * c.len]); });
      for (const r of w.rail.trains) r.cars.forEach((c, i) => { w.rail.carPose(r, i, o); for (const d of [-0.4, -0.2, 0, 0.2, 0.4]) train.push([o.x + o.dx * d * c.len, o.z + o.dz * d * c.len]); });
      for (const c of w.traffic.cars) if (!c.parked) for (const [a, b] of train) if (Math.hypot(lines.get(c)![0]![0] - a, lines.get(c)![0]![1] - b) < 12) for (const [x, z] of lines.get(c)!) assert.ok(Math.hypot(x - a, z - b) > 1.5, `Zug trifft ${c.name} bei ${x.toFixed(1)}, ${z.toFixed(1)}, t=${t.toFixed(0)}`);
    });
    assert.ok(waited.size > 1, `Draußen soll man sie vor den Schranken warten sehen: ${[...waited].join(', ')}`);
    for (const c of cars) {
      if (c.kind === 'bus') for (const { name: stop } of busStops.rechts) assert.ok(seen.get(c)!.has(stop), `${c.name} hielt nie in ${stop}`);
      if (c.kind === 'traktor') assert.deepEqual([...seen.get(c)!].sort(), ['leer', 'voll']);
    }
  });

test('Spuren liegen auf der Fahrbahn, Haltestellen abseits von Gleis und Kreuzung', () => {
  for (const l of lanes) if (l.land && !l.conn) for (let i = 0; i < l.path.n; i += 4) assert.ok(Math.min(...landRoads.filter((r) => !r.pencil).map((r) => r.path.nearest(l.path.xs[i]!, l.path.zs[i]!).d)) < 1.35, `${l.edge.id} verlässt die Straße`);
  for (const s of [...busStops.rechts, ...busStops.links]) {
    assert.ok(s.s > 6.3 && s.lane.path.len - s.s > 1.7, `${s.name}: zu nah an der Kreuzung`);
    for (const g of s.lane.crossings) assert.ok(s.s < g.s - 3 || s.s > g.s + 8, `${s.name}: Halt auf dem Bahnübergang`);
    if (s.name !== 'Markt') for (const p of [ring, railLake, railFront, railTown]) assert.ok(p.nearest(...s.wait).d > 3, `${s.name}: Wartende stehen am Gleis`);
  }
  assert.ok(BUS_DWELL > 5);
});

test('Auf der Fahrbahn wölbt sich kein Buckel, auch nicht an Einmündung und Stadtrand', () => {
  // Offen (docs/offen.md): An der Gabelung in den Wollweiden laufen Wendeschleife und Spinnweg nebeneinander auf verschiedener Höhe.
  for (const [i, p] of roadsAcross.entries()) if (!landRoads[i]!.pencil && landRoads[i]!.id !== 'spinnweg') for (let s = 0; s < p.len; s += 0.5) for (const side of [-1.6, -0.8, 0, 0.8, 1.6]) {
    p.at(s, o, side);
    const y = p.at(s, pose()).y, up = heightAt(o.x, o.z) - y;
    assert.ok(up < 0.25, `${landRoads[i]!.id}: ${up.toFixed(2)} zu hoch bei ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
  }
});

test('Wer am geparkten Wagen vorbeigeht, streift ihn nicht', () => {
  // Halbe Wagenbreite und eine halbe Schulter
  for (const b of PARKING) for (let back = 0; back <= 3; back += 0.5) {
    b.lane.path.at(b.s - back, o, b.lat);
    assert.ok(wayDist(o.x, o.z) > 1, `Fußweg nur ${wayDist(o.x, o.z).toFixed(2)} neben dem Wagen bei ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
  }
});

test('Winterdienst „Lawine“ räumt nach dem Schnee die Landstraßen, die anderen bleiben hinter ihm', () => {
  const w = world(), plough = own(w).find((c) => c.kind === 'räumer')!, land = lanes.filter((l) => l.land && !l.conn);
  w.weather.set('schnee', 1e9);
  let out = false;
  for (let k = 0; k < 80 && !out; k++) run(w, 1, () => { out ||= plough.work; });
  assert.ok(out, 'er rückt aus');
  w.weather.set('klar', 1e9);
  const before = w.traffic.roadSnow(land);
  run(w, 1500, () => {});
  assert.ok(w.traffic.roadSnow(land) < 0.12 && before > 0.3, `${before} → ${w.traffic.roadSnow(land)}`);
});

test('Wer über die Landstraße geht, hat Vortritt', () => {
  const w = world(), bus = own(w).find((c) => c.name.includes('Rechts'))!, p = w.people.list[0]!;
  const lane = lanes.find((l) => landPaths.has(l) && l.edge.id === 'land/ost' && l.dir < 0)!, [cross] = landPaths.get(lane)!;
  // Von der Seite her, quer zur Straße
  const at = lane.path.at(cross!.s, pose());
  const [nx, nz] = [-at.dz, at.dx];
  Object.assign(p, { visible: true, pose: 'geh', heading: Math.atan2(nx, nz), x: 0, z: 0 });
  let u = -8, waited = 0, near = Infinity;
  run(w, 330, () => {
    w.traffic.point(bus, 0, o);
    const front = bus.lane === lane ? cross!.s - bus.s : Infinity;
    // Er geht los, wenn der Bus gut zwei Längen weit weg ist, und lässt sich Zeit.
    if (front < 14 && u < 8) u += DT * 1.1;
    [p.x, p.z] = [at.x + nx * u, at.z + nz * u];
    if (front > -bus.len - 1 && front < 30 && Math.abs(u) < 1.6) near = Math.min(near, front);
    if (front > 0 && front < 14 && bus.v < 0.05) waited += DT;
  });
  assert.ok(u >= 8 && waited > 1, `gewartet ${waited.toFixed(1)} s, gegangen bis ${u.toFixed(1)}`);
  assert.ok(near > 1.8, `${near}`);
  assert.ok(bus.lane !== lane || bus.s > cross!.s + 10, 'danach fährt der Bus weiter');
});
