import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUR } from '../src/sim/visit.ts';
import { World } from '../src/sim/world.ts';
import { floorAt, houses, inRect, roads } from '../src/world/layout.ts';

const world = (day: number, hour: number): World => {
  const w = new World();
  w.day = day;
  w.hour = hour;
  return w;
};
const hours = (n: number) => Math.round(n * HOUR * 30);
const run = (w: World, h: number, each?: () => void) => {
  for (let i = 0; i < hours(h); i++) {
    w.step(1 / 30);
    if (i % 15 === 0) each?.();
  }
};
const trace = (w: World) => w.people.list.map((p) => `${p.x.toFixed(4)},${p.z.toFixed(4)},${p.pose},${p.note}`).join('|');

/** Wacht darüber, dass niemand feststeckt, jeder Platz einem gehört und niemand im anderen steht. */
function watch(w: World): () => void {
  const P = w.people, seat = new Map<string, { id: number; t: number }>(), pos = new Map<number, { x: number; z: number; t: number }>(), close = new Map<number, number>();
  return () => {
    const at = `Tag ${w.day}, ${w.hour.toFixed(2)} Uhr`, holds = new Map<number, string>();
    for (const [id, r] of P.visits.rooms)
      r.seats.forEach((p, i) => {
        const key = `${id}#${i}`, o = seat.get(key);
        if (!p) return void seat.delete(key);
        if (o?.id !== p.id) seat.set(key, { id: p.id, t: w.time });
        else assert.ok(w.time - o.t < 500, `${at}: ${key} bleibt von ${p.name} belegt`);
        assert.ok(!p.inside, `${at}: ${p.name} ist daheim und belegt ${key}`);
        // Wer Zug fährt, belegt neben der Reise einen Warteplatz am Bahnsteig.
        const other = holds.get(p.id);
        assert.ok(!other || (id.startsWith('stadt/bahnhof:') && other.startsWith('stadt/bahnhof:')), `${at}: ${p.name} belegt ${key} und ${other}`);
        holds.set(p.id, id);
      });
    for (const p of P.list) {
      if (!p.visible || p.pose !== 'geh') {
        pos.delete(p.id);
        continue;
      }
      const o = pos.get(p.id);
      if (!o || Math.hypot(o.x - p.x, o.z - p.z) > 0.15) pos.set(p.id, { x: p.x, z: p.z, t: w.time });
      // Im Laternenumzug wartet einer auf den anderen.
      else assert.ok(w.time - o.t < 45, `${at}: ${p.name} steckt fest bei ${p.x.toFixed(1)},${p.z.toFixed(1)} (${p.note})`);
    }
    const standing = P.list.filter((p) => p.visible && p.pose !== 'geh' && p.speed < 0.1 && p.day);
    for (let i = 0; i < standing.length; i++)
      for (let k = i + 1; k < standing.length; k++) {
        const a = standing[i]!, b = standing[k]!, key = a.id * 1000 + b.id;
        const t = Math.hypot(a.x - b.x, a.z - b.z) < 0.27 && Math.abs(a.y - b.y) < 0.5 ? (close.get(key) ?? 0) + 0.5 : 0;
        close.set(key, t);
        assert.ok(t < 6, `${at}: ${a.name} (${a.note}) steht in ${b.name} (${b.note}) bei ${a.x.toFixed(1)},${a.z.toFixed(1)}`);
      }
  };
}

test('Plätze liegen frei von Häusern und Straßen und nicht ineinander', () => {
  const all: { id: string; x: number; z: number }[] = [];
  for (const [id, r] of new World().people.visits.rooms) {
    if (typeof r.offer.room === 'number') continue;
    for (const { at: [x, z] } of r.offer.room) {
      assert.ok(Number.isFinite(floorAt(x, z)));
      // Häuser mit eigener Hülle sind offene Räume ihres Areals, darin sitzt man wirklich.
      for (const h of houses) assert.ok(h.shell || !inRect(h, x, z, 0.15), `${id} liegt in ${h.name}`);
      for (const e of roads) assert.ok(e.path.nearest(x, z).d > 2.5, `${id} liegt auf der Straße ${e.id}`);
      // Genau derselbe Punkt ist ein Stuhl für mehrere Tätigkeiten. Ob dort je zwei zugleich sind, prüft der Welttag.
      for (const o of all) {
        const d = Math.hypot(o.x - x, o.z - z);
        assert.ok(d < 0.001 || d > 0.599, `${id} und ${o.id} liegen ineinander`);
      }
      all.push({ id, x, z });
    }
  }
  assert.ok(all.length > 60);
});

test('zwei Welttage: niemand steckt fest, kein Platz bleibt belegt, die Orte haben Besuch', { timeout: 60_000 }, () => {
  const w = world(1, 5), look = watch(w), seen = new Set<string>(), V = w.people.visits;
  let sitting = 0, deer = 0;
  run(w, 48, () => {
    look();
    for (const [id, r] of V.rooms) if (r.seats.some((p) => p)) seen.add(id);
    if (w.people.list.some((p) => p.pose === 'sitz' && p.day)) sitting++;
    if (w.people.wild.guests) deer++;
  });
  for (const id of ['stadt/post-schule:schule', 'stadt/post-schule:schneeball', 'stadt/post-schule:post', 'stadt/altstadt:kirche', 'stadt/altstadt:gasthof', 'stadt/burgruine:feuer', 'stadt/westwald:krippe', 'stadt/westwald:ausfahrt', 'stadt/bergdorf:aussicht', 'stadt/weihnachtsmarkt:bummel'])
    assert.ok(seen.has(id), `${id} blieb leer`);
  assert.ok(sitting > 200, `nur ${sitting / 2} s sitzt jemand`);
  assert.ok(deer > 0, 'kein Reh an der Krippe');
  assert.ok(w.people.cableway.rides >= 20, `nur ${w.people.cableway.rides} Fahrgäste`);
  const c = w.people.meetings.count;
  assert.ok(c.gruß && c.schwatz && c.nachbarn && c.geleit, JSON.stringify(c));
});

test('gleicher Start ergibt den gleichen Tag', { timeout: 60_000 }, () => {
  const a = world(2, 9), b = world(2, 9);
  run(a, 12);
  run(b, 12);
  assert.equal(trace(a), trace(b));
});

test('Die Uhr springt, während jemand aus der Tür tritt: niemand geht nachts noch zum Markt', { timeout: 60_000 }, () => {
  // Morgens verlassen viele das Haus, da steht immer gerade jemand in der Tür.
  for (const [day, from, to] of [[1, 7, 23], [2, 7.5, 2], [5, 8, 23.5]] as const) {
    const w = world(day, from), P = w.people;
    run(w, 0.3);
    const inside = new Set(P.list.filter((p) => p.day && p.inside));
    let out = null;
    for (let i = 0; i < hours(4) && !out; i++) {
      w.step(1 / 30);
      out = [...inside].find((p) => !p.inside && !p.within) ?? null;
    }
    assert.ok(out, 'niemand kam aus der Tür');
    w.hour = to;
    run(w, 0.1);
    const busy = () => [...P.visits.rooms.values()].flatMap((r) => r.seats.flatMap((p) => (p && !P.visits.isOpen(r.offer) ? [`${p.name}: ${r.offer.id}`] : [])));
    run(w, 1, () => assert.deepEqual(busy(), [], `um ${w.hour.toFixed(2)} Uhr`));
    assert.ok(out.inside || P.visits.isOpen(P.visits.rooms.get('stadt/altstadt:gasthof')!.offer), `${out.name} ist um ${w.hour.toFixed(2)} Uhr noch unterwegs: ${out.note}`);
  }
});

test('Sturm, Stromausfall und Zeitsprung lassen niemanden zurück', { timeout: 60_000 }, () => {
  const w = world(1, 10), look = watch(w), { visits: V, cableway: C } = w.people;
  run(w, 2, look);
  w.weather.set('sturm', 40);
  run(w, 1.2, look);
  for (const [id, r] of V.rooms) if (r.offer.inside === undefined && !r.offer.roofed && !r.offer.script) assert.ok(r.seats.every((p) => !p), `${id} ist im Sturm besetzt`);
  // Der Strom fällt aus, während jemand in der Luft ist.
  for (let i = 0; i < hours(6) && !C.cabins.some((c) => c.riders.length); i++) w.step(1 / 30);
  const riders = C.cabins.flatMap((c) => c.riders);
  assert.ok(riders.length, 'niemand fährt Seilbahn');
  w.power.blackout();
  const up = new Set(riders);
  run(w, 14, () => {
    look();
    for (const p of up) if (!C.cabins.some((c) => c.riders.includes(p))) up.delete(p);
  });
  assert.equal(up.size, 0, 'nach dem Stromausfall steigt niemand aus');
  w.hour = 12.5;
  run(w, 0.06);
  assert.ok(C.cabins.every((c) => c.riders.length === 0), 'nach dem Zeitsprung sitzt noch jemand in der Gondel');
  run(w, 0.34);
  assert.ok(V.at('stadt/post-schule:schule').length >= 8, 'mittags fehlen die Kinder in der Schule');
  run(w, 6, look);
});
