import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { crossingDefs, zebras } from '../src/world/layout.ts';
import { receivers } from '../src/sim/parcels.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';

type Box = { x: number; z: number; dx: number; dz: number; l: number; w: number };
// Treffer melden mit `if (hit(…)) assert.fail(…)`: So entsteht der Text nur im Fehlerfall, sonst kostet er mehr als die Simulation.
const hit = (a: Box, b: Box): boolean => {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (a.l + b.l) / 2 + 2) return false;
  const pts = (q: Box) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => [q.x + (q.dx * q.l * u!) / 2 - (q.dz * q.w * v!) / 2, q.z + (q.dz * q.l * u!) / 2 + (q.dx * q.w * v!) / 2] as const);
  const A = pts(a), B = pts(b);
  for (const [ax, az] of [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]] as const) {
    const pa = A.map(([x, z]) => x * ax + z * az), pb = B.map(([x, z]) => x * ax + z * az);
    if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
  }
  return true;
};

/** Ein Mensch als Kästchen. Das meiste ist weit weg, deshalb entsteht es erst in Reichweite: Die Prüfung läuft je Welttag millionenfach. */
const hitPerson = (a: Box, p: { x: number; z: number }): boolean => Math.hypot(a.x - p.x, a.z - p.z) <= (a.l + 0.3) / 2 + 2 && hit(a, { x: p.x, z: p.z, dx: 1, dz: 0, l: 0.3, w: 0.3 });

/**
 * `cat` und `storm`: nach so vielen Tagen kommen Katze (mit Stromausfall) und Sturm. `least`: so viele Päckchen und verpasste Züge mindestens.
 * Mehr als einen Tag der ganzen Welt schafft ein Lauf nicht sicher in 10 Sekunden, daher mehrere Dateien. Drei Tage am Stück laufen nur mit der Stadt.
 */
export const worldDays = (days: number, [day, hour]: [number, number], { cat, storm }: { cat: number; storm: number }, least: { parcels: number; misses: number }): Promise<void> => test(`${days} Welttag(e) ab Tag ${day}, ${hour} Uhr: nichts kollidiert, nichts blockiert, Pakete kommen an`, { timeout: 60_000 }, () => {
  const w = new World();
  w.day = day;
  w.hour = hour;
  const seen: Record<string, number> = {};
  w.on((k) => (seen[k] = (seen[k] ?? 0) + 1));
  const o = pose();
  const still = w.traffic.cars.map(() => 0), trainStill = w.rail.trains.map(() => 0);
  const steps = (DAY_SECONDS * days) / STEP;
  let delivered = 0, kmCars = 0;
  for (let i = 0; i < steps; i++) {
    if (i === Math.round(DAY_SECONDS * cat / STEP)) w.events.trigger('katze');
    if (i === Math.round(DAY_SECONDS * storm / STEP)) w.weather.set('sturm', 120);
    w.step(STEP);
    delivered = Math.max(delivered, w.parcels.total);
    if (i % 3) continue;
    const at = `t=${w.time.toFixed(1)} h=${w.hour.toFixed(2)}`;
    const cars: (Box & { n: string })[] = w.traffic.cars.flatMap((c) => {
      const p = w.traffic.pose(c, pose()), all = [{ n: c.name, x: p.x, z: p.z, dx: p.dx, dz: p.dz, l: c.body * 0.94, w: 1.5 }];
      // Der Anhänger folgt der Spur, er ist hinten 2,5 lang.
      if (c.len > c.body) {
        w.traffic.point(c, c.len - 1.25, p);
        all.push({ n: c.name, x: p.x, z: p.z, dx: p.dx, dz: p.dz, l: 2.4, w: 1.5 });
      }
      return all;
    });
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) if (cars[a]!.n !== cars[b]!.n && hit(cars[a]!, cars[b]!)) assert.fail(`${at}: ${cars[a]!.n} trifft ${cars[b]!.n} bei ${cars[a]!.x.toFixed(1)},${cars[a]!.z.toFixed(1)}`);
    const rail = w.rail.trains.map((t) => t.cars.map((c, k) => {
      w.rail.carPose(t, k, o);
      return { x: o.x, z: o.z, dx: o.dx, dz: o.dz, l: c.len, w: 2 } as Box;
    }));
    for (let a = 0; a < rail.length; a++) {
      for (let b = a + 1; b < rail.length; b++) for (const x of rail[a]!) for (const y of rail[b]!) if (hit(x, y)) assert.fail(`${at}: Züge ${a}/${b} bei ${x.x.toFixed(1)},${x.z.toFixed(1)}`);
      for (const x of rail[a]!) for (const c of cars) if (hit(x, c)) assert.fail(`${at}: Zug ${a} trifft ${c.n}`);
      for (const x of rail[a]!) for (const p of w.people.list) if (p.visible && Math.abs(p.z - 46.3) > 0.5) if (hitPerson(x, p)) assert.fail(`${at}: Zug ${a} trifft ${p.name} (${p.note}) bei ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    }
    for (const p of w.people.list) {
      if (!p.visible) continue;
      for (const c of cars) if (!p.name.includes('Paketdienst') && p !== w.people.volta) if (hitPerson(c, p)) assert.fail(`${at}: ${c.n} trifft ${p.name} (${p.note}) bei ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      assert.ok(Number.isFinite(p.x + p.y + p.z), p.name);
    }
    w.traffic.cars.forEach((c, k) => {
      still[k] = c.parked || c.v > 0.05 ? 0 : still[k]! + 3 * STEP;
      kmCars += c.v * STEP * 3;
      assert.ok(still[k]! < 75, `${at}: ${c.name} steckt fest (${c.note}) auf ${c.lane.edge.id} s=${c.s.toFixed(1)}/${c.lane.path.len.toFixed(1)}`);
    });
    w.rail.trains.forEach((t, k) => {
      trainStill[k] = t.v > 0.05 || w.power.out ? 0 : trainStill[k]! + 3 * STEP;
      assert.ok(trainStill[k]! < 90, `${at}: ${t.name} steckt fest (${t.note}) ${t.edge} s=${t.s.toFixed(1)}`);
    });
    for (const z of w.traffic.zebraPeds) assert.ok(z >= 0);
  }
  console.log({ seen, delivered, receivers: receivers.length, misses: w.people.misses, snowman: w.people.snowman, kmCars, zebras: zebras.length, crossings: crossingDefs.length });
  console.log(w.chronicle.entries.map((e) => `T${e.day} ${e.hour.toFixed(1)} ${e.text}`).join('\n'));
  assert.ok(delivered > least.parcels, `nur ${delivered} Pakete zugestellt`);
  assert.ok(seen.strom! >= 5, 'alle fünf Viertel kehren nach dem Ausfall zurück');
  assert.ok(w.people.misses > least.misses, 'Herr Eilig verpasst Züge');
});
