// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { platscher } from '../src/regions/harzmeer/platsch.ts';
import { test } from 'node:test';
import { DOORS } from '../src/advent.ts';
import { Shown } from '../src/shown.ts';
import type { Ref, VehicleId, WorldEvent } from '../src/contract.ts';
import { network } from '../src/regions/network.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { ring } from '../src/world/table/network.ts';
import { TABLE, regionAt, regionId } from '../src/world/table/regions.ts';

const spot = { x: 200, y: 5, z: 30 };
const make = (seconds = 5) => {
  const w = new World(network.lines[0]!.trains), touched: string[] = [];
  const port = new SimPort(new Shown(w), { touch: (n) => touched.push(n), puff: () => {} }, { panel: spot, levers: Array.from({ length: 5 }, () => spot), view: { min: 3, max: 166 } });
  const run = (sec: number) => {
    for (let i = 0; i < sec * 30; i++) {
      port.tick();
      w.step(1 / 30);
    }
    port.tick();
  };
  run(seconds);
  const events: WorldEvent[] = [];
  port.on((e) => events.push(e));
  return { w, port, run, events, touched };
};

test('jede Kennung ist eindeutig, auffindbar und liegt irgendwo', () => {
  const { port } = make(), a = port.atlas;
  const all: Ref[] = [...port.people(), ...port.vehicles(), ...a.places.map((p) => p.id), ...a.things.map((t) => t.id), ...a.regions.map((r) => r.id)];
  assert.equal(new Set(all).size, all.length);
  for (const r of all) assert.ok(port.locate(r)?.every(Number.isFinite), r);
  const places = new Set(a.places.map((p) => p.id));
  for (const t of a.things) assert.ok(places.has(t.place), `${t.id}: Ort ${t.place} fehlt`);
  for (const id of port.people()) {
    const p = port.person(id)!;
    assert.ok(p.name && p.role && p.now, id);
    assert.match(p.look.coat + p.look.hat, /^(#[0-9a-f]{6}){2}$/);
    if (p.where.kind !== 'fahrzeug' && p.where.place) assert.ok(places.has(p.where.place), p.where.place);
    assert.ok(p.plan.filter((s) => s.state === 'jetzt').length <= 1);
  }
  assert.equal(port.find('eilig', 5)[0]?.ref, 'person:herr-eilig');
  assert.ok(port.find('', 4).length <= 4);
  assert.equal(port.find('glutwinkel', 5)[0]?.ref, 'region:glutwinkel', 'Gegenden stehen vor ihren Orten');
});

test('Fundstücke und die Tür dorthin liegen auf dem Rahmen vor dem Tisch, nicht im Meer', () => {
  const { port } = make(), door = DOORS[17]!.view!;
  for (const id of ['ort:keks', 'ort:farben'] as const) {
    const { at, region } = port.atlas.places.find((p) => p.id === id)!;
    assert.ok(at.z > TABLE.z1 && at.z < TABLE.z1 + 8, `${id}: z ${at.z}`);
    assert.equal(region, regionId(regionAt(at.x, at.z)));
    // Bildmitte und halbe Breite bei 16:9
    assert.ok(Math.abs(at.z - door[1]) < 2 && Math.abs(at.x - door[0]) < door[4] * 0.5, `Tür 18 zeigt ${id} nicht`);
  }
});

test('Die Ringzüge sind zu finden, stehen auf der Karte und sagen, wohin sie fahren', () => {
  const { port, run } = make(), id = port.find('tellerrand-express', 3)[0]!.ref as VehicleId, seen = new Set<string>();
  const { line } = port.trains().find((t) => t.id === id)!;
  assert.equal(line.length, port.cars(id).length);
  for (const [x, z] of line) assert.ok(ring.nearest(x, z).d < 0.5, `${x}, ${z}`);
  for (let i = 0; i < 90; i++) {
    seen.add(port.vehicle(id)!.now);
    run(1);
  }
  assert.ok([...seen].some((s) => /^hält in \S/.test(s)) && [...seen].some((s) => /^fährt nach \S/.test(s)), [...seen].join());
  assert.notDeepEqual(port.trains().find((t) => t.id === id)!.line[0], line[0]);
});

test('Hebel schaltet ein Viertel, meldet die Stellung und auch Voltas Reparatur', () => {
  const { w, port, run, events } = make();
  assert.equal(port.position('ding:hebel-1'), 'an');
  assert.ok(port.ask({ kind: 'berühren', thing: 'ding:hebel-1' }).ok);
  run(0.1);
  assert.ok(w.power.failed[1]);
  assert.deepEqual(events.filter((e) => e.kind === 'griff'), [{ kind: 'griff', thing: 'ding:hebel-1', position: 'aus' }]);
  w.power.failed[1] = false;
  run(0.1);
  assert.deepEqual(events.filter((e) => e.kind === 'griff').at(-1), { kind: 'griff', thing: 'ding:hebel-1', position: 'an' });
  assert.equal(port.ask({ kind: 'berühren', thing: 'ding:hebel-1', position: 'quer' }).ok, false);
});

test('Gruß, Weiche und Zeitungen überstehen das Speichern, der Gruß aus dem Link nicht', () => {
  const a = make();
  a.port.ask({ kind: 'gruß', text: 'Hallo Oma' });
  a.port.ask({ kind: 'berühren', thing: 'ding:weiche-bahnhof', position: 'see' });
  a.port.print();
  a.port.greet('Nur heute', false);
  assert.equal(a.port.greeting(), 'Nur heute');
  const b = make();
  b.port.restore(JSON.parse(JSON.stringify(a.port.kept())));
  assert.equal(b.port.greeting(), 'Hallo Oma');
  assert.equal(b.port.position('ding:weiche-bahnhof'), 'see');
  assert.equal(b.port.papers()[0]?.lead.text, a.port.papers()[0]?.lead.text);
  b.port.restore({ route: 'mond' });
  assert.equal(b.port.position('ding:weiche-bahnhof'), 'see');
});

test('Neu geladen steht die heutige Zeitung noch da, ein neuer Tag bringt eine neue', () => {
  const a = make();
  a.w.chronicle.log('probe', 'Etwas Großes ist geschehen.', 99);
  a.port.open();
  const lead = a.port.papers()[0]!.lead.text;
  assert.equal(lead, 'Etwas Großes ist geschehen.');
  const b = make();
  b.port.restore(a.port.kept());
  b.port.open();
  assert.equal(b.port.papers()[0]!.lead.text, lead);
  b.w.day++;
  b.port.open();
  assert.deepEqual(b.port.papers().map((p) => p.day), [b.w.day, b.w.day - 1]);
});

test('Vorlauf erreicht die Stunde, eine neue Bitte bricht ihn ab', () => {
  const { w, port, run } = make();
  let there = 0;
  port.warpTo(18, () => there++);
  run(12);
  assert.equal(there, 1);
  assert.ok(w.hour >= 18 && w.hour < 19);
  port.warpTo(6, () => there++);
  port.ask({ kind: 'stunde', hour: 12 });
  run(2);
  assert.equal(there, 1);
  port.ask({ kind: 'gang', pace: 'steht' });
  const h = w.hour;
  run(1);
  assert.ok(Math.abs(w.hour - h) < 0.05);
});

test('Überraschung meldet ihr Ereignis erst nach der Antwort', () => {
  const { port, run, events } = make();
  const a = port.ask({ kind: 'überraschung' });
  assert.equal(events.length, 0);
  assert.ok(a.text);
  run(1);
  if (a.ok) assert.ok(events.some((e) => e.kind === 'geschehen' && e.on));
});

test('ein Schneeball neben jemanden, der steht, trifft und bringt ihn zum Lachen', () => {
  const { w, port, run } = make();
  const p = w.people.list.find((q) => q.kind !== 'fuchs' && q.visible && q.pose !== 'geh')!, id = port.idOf(p);
  assert.equal(port.target({ x: p.x, y: p.y + 40, z: p.z }), null);
  w.viewer.look({ x: p.x + 5, y: p.y + 9, z: p.z + 12 }, p, true);
  p.mood = 'ruhig';
  const at = { x: p.x + 0.1, y: p.y, z: p.z }, on = port.target(at);
  assert.equal(on, id);
  assert.ok(port.ask({ kind: 'werfen', at, on }).ok);
  const hit: unknown[] = [];
  // Anderswo dürfen Kinder in derselben Sekunde ihre eigene Schlacht führen.
  w.on((kind, n) => void (kind === 'schneeball' && w.people.list.some((q) => q.id === n && Math.hypot(q.x - at.x, q.z - at.z) < 6) && hit.push(n)));
  run(1);
  assert.deepEqual(hit, [p.id]);
});

test('Ein Schneeball ins Harzmeer platscht an der Oberfläche, nicht am Grund', () => {
  const { w, port, run, touched } = make();
  w.viewer.look({ x: 60, y: 8, z: 124 }, { x: 60, z: 112 }, true);
  touched.length = 0;
  assert.ok(port.ask({ kind: 'werfen', at: { x: 60, y: -7.2, z: 112 }, on: null }).text);
  run(1);
  assert.deepEqual(touched, ['platsch']);
  const [x, z] = platscher(w).at(-1)!.at;
  assert.ok(x === 60 && z > 112.5 && z < 114, `${x}/${z}`);
});

test('Wo hinter einem Ort ein Haus steht, klopft es', () => {
  const { port } = make();
  for (const id of ['ort:leuchtturm', 'ort:schaeferwagen', 'ort:dorfschule', 'ort:kalter-ofen', 'ort:dicke-schicht'] as const) {
    assert.equal(port.atlas.places.find((p) => p.id === id)?.door, true, id);
  }
  for (const p of port.atlas.places) assert.equal(port.ask({ kind: 'klopfen', place: p.id }).ok, p.door === true, p.id);
});

test('Von Hand gewähltes Wetter ist in fünf Sekunden da, von selbst zieht es gemächlich auf', () => {
  const hand = make(), selbst = make();
  hand.w.weather.set('klar', 1e9);
  selbst.w.weather.auto = false;
  selbst.w.weather.set('sturm', 1e9);
  hand.port.ask({ kind: 'wetter', weather: 'sturm' });
  hand.run(5);
  selbst.run(5);
  assert.ok(hand.w.weather.snowfall > 0.9, `erst ${hand.w.weather.snowfall}`);
  assert.ok(selbst.w.weather.snowfall < 0.8, `schon ${selbst.w.weather.snowfall}`);
  assert.ok(hand.w.traffic.roadSnow() > 0.4, `Straßen erst ${hand.w.traffic.roadSnow()}`);
});
