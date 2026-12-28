// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hours, run, watch, world } from './life-welt.ts';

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
