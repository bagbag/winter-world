// Rechenzeit: 20 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { network } from '../src/regions/network.ts';
import { JOIN, LEAVE } from '../src/sim/rail.ts';
import { RING_POINTS } from '../src/sim/freitag.ts';
import type { CarPose } from '../src/sim/line.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';
import { LINK_IN, LINK_OUT } from '../src/world/layout.ts';

const DT = 1 / 30, { trains } = network.lines[0]!;
type Car = CarPose & { readonly len: number };
type Unit = { readonly name: string; readonly v: number; readonly cars: readonly Car[] };
/** Alle Züge beider Netze, Wagen für Wagen */
function units(w: World): Unit[] {
  const at = (len: number, put: (o: CarPose) => unknown): Car => {
    const o = { ...pose(), dy: 0, len };
    put(o);
    return o;
  };
  return [
    ...w.rail.trains.map((t) => ({ name: t.name, v: t.v, cars: t.cars.map((c, k) => at(c.len, (o) => w.rail.carPose(t, k, o))) })),
    ...w.ring.trains.map(({ line, v }) => ({ name: v.name, v: v.v, cars: v.cars.map((c, k) => at(c.len, (o) => line.carPose(v, k, o))) })),
  ];
}
/** Überschneiden sich zwei Wagen von oben gesehen? */
function touch(a: Car, b: Car): boolean {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (a.len + b.len) / 2 + 2) return false;
  const corners = (q: Car) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => [q.x + (q.dx * q.len * u!) / 2 - q.dz * 0.86 * v!, q.z + (q.dz * q.len * u!) / 2 + q.dx * 0.86 * v!] as const);
  const A = corners(a), B = corners(b);
  return [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]].every(([x, z]) => {
    const p = A.map((q) => q[0] * x! + q[1] * z!), r = B.map((q) => q[0] * x! + q[1] * z!);
    return Math.max(...p) > Math.min(...r) && Math.max(...r) > Math.min(...p);
  });
}
const clash = (list: readonly Unit[]): string | null => {
  for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) if (a.cars.some((x) => b.cars.some((y) => touch(x, y)))) return `${a.name} und ${b.name}`;
  return null;
};
/** Nur die Bahnen, dafür lange */
const run = (w: World): void => {
  w.time += DT;
  w.rail.step(DT);
  w.ring.step(DT, w.rail.collecting);
};

test('Kurzer Freitag: Auf jedem Bogen hat er ganz Platz, während er auf das andere Netz wartet', () => {
  const { len } = new World(trains).ring.freitag!.train;
  // Heck hinter der Weiche, Spitze vor der nächsten, je mit Haltabstand
  assert.ok(LINK_IN.meet - 1.2 - len > LINK_IN.free && LINK_OUT.meet - 1.2 - len > LINK_OUT.free);
  assert.ok(JOIN < LINK_IN.to && LEAVE > LINK_OUT.from && RING_POINTS.hinaus[0] < LINK_OUT.to && RING_POINTS.herein[1] > LINK_IN.from);
});

for (const [name, route] of [['wechselnde Weiche', null], ['Stadtbogen', 'stadt']] as const)
  test(`Kurzer Freitag: zwei Weltentage ohne Berührung, Sprung oder Stillstand (${name})`, () => {
    const w = new World(trains), { ring, rail } = w, halts = new Map<string, number>(), still = new Map<string, number>();
    let before = units(w), was = '';
    for (let i = 0; i < 1320 / DT; i++) {
      const t = i * DT, dark = t % 400 > 290;
      // Stromausfälle, und von Hand gestellt wird zu jeder Unzeit.
      w.power.level.fill(dark ? 0 : 1);
      if (route) rail.route = route;
      else if (i % 1110 === 0) rail.route = (['see', 'auto', 'stadt'] as const)[(i / 1110) % 3]!;
      run(w);
      const { line, train } = ring.freitag!, halt = train.state === 'hält' ? line.stopOf(train)!.place : '';
      if (halt && halt !== was) halts.set(halt, (halts.get(halt) ?? 0) + 1);
      was = halt;
      if (i % 3) continue;
      const now = units(w);
      assert.equal(clash(now), null, `nach ${t.toFixed(1)} s`);
      now.forEach((u, k) => {
        u.cars.forEach((c, j) => {
          const b = before[k]!.cars[j]!;
          assert.ok(Math.hypot(c.x - b.x, c.z - b.z) < 1.2, `${u.name} springt nach ${t.toFixed(1)} s`);
        });
        still.set(u.name, u.v > 0.02 || dark ? 0 : (still.get(u.name) ?? 0) + 3 * DT);
        assert.ok(still.get(u.name)! < 60, `${u.name} steht nach ${t.toFixed(1)} s fest`);
      });
      before = now;
    }
    assert.equal(halts.size, network.lines[0]!.stops.length, 'acht Halte am Ring und die Fabrik');
  });

test('Kurzer Freitag: Der Lange Samstag kommt mit ihm auf die Sekunde so an wie ohne ihn', () => {
  // Seine Runde dauert genau einen Tag. Jede Verspätung bliebe und brächte ihn um die Leute an den Ladekränen.
  const w = new World(trains), alone = new World(trains).ring.line, both = w.ring.line, id = 'fahrzeug:samstag';
  const own = (l: typeof both) => l.vehicles.find((v) => v.id === id)!;
  for (let i = 0; i < 4 * 660 / DT; i++) {
    run(w);
    alone.step(DT);
    if (i % 30 === 0) assert.ok(Math.abs(own(both).s - own(alone).s) < 0.5, `nach ${(i * DT).toFixed(0)} s`);
  }
});

test('Kurzer Freitag: Speicherstand, auch ein kaputter, bringt nie zwei Züge zusammen', () => {
  const w = new World(trains), places: string[] = [];
  let kept = 0;
  for (let i = 0; i < 660 / DT; i++) {
    run(w);
    if (i % 600) continue;
    const saved = JSON.parse(JSON.stringify(snapshot(w))), fresh = new World(trains);
    restore(fresh, read(saved)!);
    const a = w.ring.freitag!.train, b = fresh.ring.freitag!.train;
    if (Math.abs(a.s - b.s) < 1e-6) kept++;
    places.push(b.s.toFixed(0));
    for (let k = 0; k < 40 / DT; k++) {
      run(fresh);
      if (k % 15 === 0) assert.equal(clash(units(fresh)), null, `geladen nach ${(i * DT).toFixed(0)} s, ${(k * DT).toFixed(1)} s später`);
    }
  }
  assert.ok(kept > 5 && new Set(places).size > kept / 2, `nur ${kept} Lagen übernommen`);
  const good = snapshot(w), start = new World(trains).ring.freitag!.save();
  for (const bad of [null, 7, {}, { train: null, aboard: 3, letters: 1 }, { train: { ...good.freitag!.train, s: Number.NaN }, aboard: 3, letters: 1 }, { train: good.ring![0], aboard: 3, letters: 1 }, { ...good.freitag, aboard: 1e9 }]) {
    const fresh = new World(trains);
    restore(fresh, read(JSON.parse(JSON.stringify({ ...good, freitag: bad })))!);
    const now = fresh.ring.freitag!;
    assert.ok(now.aboard >= 0 && now.aboard <= 8 && Number.isFinite(now.train.s), JSON.stringify(bad));
    if (!(bad && typeof bad === 'object' && 'aboard' in bad && bad.aboard === 1e9)) assert.equal(now.train.s, start.train.s);
  }
});
