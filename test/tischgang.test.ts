// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { HUB_FREI, trittfrei } from './hilfe-tischgang.ts';
import { DAUER, pfote, stelle } from '../src/regions/klemmenau/katzenwarte/tischgang.ts';
import { RADTAPP, TURMTAPP, radlauf, turmlicht } from '../src/regions/klemmenau/katzenwarte/tapp.ts';
import { zugHält, spuren } from '../src/sim/katzengang.ts';
import { zuschauer } from '../src/sim/katzenpublikum.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';

const DT = 1 / 30;
const welt = (stunde: number, leute = true): World => {
  const w = new World(network.lines[0]!.trains);
  w.hour = stunde;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  if (!leute) w.people.step = w.flock.step = w.market.step = () => {};
  return w;
};
const lauf = (w: World, sek: number, je?: () => void): void => { for (let i = 0; i < sek / DT; i++) { w.step(DT); je?.(); } };
const füße = (w: World) => { const t = w.events.auftritt?.was === 'tischgang' ? w.events.auftritt.t : -1; return t < 0 ? [] : [0, 1, 2, 3].map((i) => pfote(i, stelle(t))).filter((f) => f.hub < HUB_FREI); };
const nah = (w: World, x: number, z: number): number => Math.min(Infinity, ...füße(w).map((f) => Math.hypot(f.x - x, f.z - z)));

test('Jede Pfote steht auf freiem Boden', () => assert.deepEqual(trittfrei(), []));

test('Züge und Autos halten vor ihr oder sind vorher hinüber, und sie kommt immer an', () => {
  const w = welt(9, false), o = { x: 0, y: 0, z: 0, dx: 0, dz: 0, dy: 0 };
  let zug = Infinity, auto = Infinity, hielt = 0, stand = 0;
  lauf(w, 170);
  for (let n = 0; n < 24; n++) {
    const ab = w.time;
    assert.ok(w.events.zeigt('tischgang'));
    for (let i = 0; w.events.auftritt; i++) {
      w.step(DT);
      if (i % 3) continue;
      for (const { line, v } of w.ring.trains) {
        if (v.v < 0.05 && zugHält(w, v, (s) => (w.ring.freitag?.train === v ? w.ring.freitag.ahead('ring', s) : line.ahead(v, s))) < 6) hielt++;
        v.cars.forEach((c, k) => {
          line.carPose(v, k, o);
          for (let b = -c.len / 2; b <= c.len / 2; b++) zug = Math.min(zug, nah(w, o.x + o.dx * b, o.z + o.dz * b));
        });
      }
      for (const c of w.traffic.cars) {
        for (let b = 0; b <= c.len; b += 0.8) auto = Math.min(auto, nah(w, w.traffic.point(c, b, o).x, o.z));
        if (!c.parked && c.v < 0.05 && Math.hypot(o.x - 245, o.z - 115) < 30) stand++;
      }
    }
    assert.ok(w.time - ab < DAUER + 40, `${w.time - ab} s`);
  }
  assert.ok(zug > 4, `Zug ${zug}`);
  assert.ok(auto > 2.2, `Auto ${auto}`);
  assert.ok(hielt > 0 && stand > 0, 'Keiner musste je warten, dann prüft das hier nichts');
});

test('Leute laufen herbei und zur Seite, niemand kommt unter eine Pfote, und alle stehen danach genau, wo sie waren', () => {
  for (const [stunde, vor] of [[9, 3], [13, 40]] as const) {
    const w = welt(stunde);
    lauf(w, vor);
    const her = new Map<string, readonly [number, number]>(), orte = new Map(w.people.list.map((p) => [p, [p.x, p.z] as const])), zurück: string[] = [];
    let eng = Infinity;
    w.events.zeigt('tischgang');
    const dabei = new Set<(typeof w.people.list)[number]>();
    for (let i = 0; i < 100 / DT && (w.events.auftritt || dabei.size); i++) {
      w.step(DT);
      const z = zuschauer(w);
      for (const p of z.keys()) {
        assert.ok(!p.aboard, `${p.name} fährt gerade`);
        if (!her.has(p.name)) her.set(p.name, orte.get(p)!), dabei.add(p);
      }
      for (const p of [...dabei]) if (!z.has(p)) {
        // Sein eigener Ablauf ging im selben Schritt weiter, höchstens ein Schrittchen.
        const [x, y] = her.get(p.name)!;
        if (Math.hypot(p.x - x, p.z - y) < 0.4) zurück.push(p.name);
        dabei.delete(p);
      }
      for (const p of w.people.list) {
        if (!dabei.has(p)) orte.set(p, [p.x, p.z]);
        if (p.visible && !p.lift && !p.aboard && p.x > 190) eng = Math.min(eng, nah(w, p.x, p.z));
      }
    }
    assert.ok(her.size >= 5, `nur ${her.size} Zuschauer`);
    assert.deepEqual(zurück.sort(), [...her.keys()].sort());
    assert.ok(eng > 2.4, `${eng}`);
    assert.ok(spuren(w).length > 40);
  }
});

test('Stromausfall, Uhrstellen, Abbruch und Laden mittendrin lassen niemanden stehen', () => {
  const w = welt(9);
  lauf(w, 3);
  w.events.zeigt('tischgang');
  lauf(w, 14);
  assert.ok(zuschauer(w).size > 2);
  const neu = welt(12);
  restore(neu, read(JSON.parse(JSON.stringify(snapshot(w))))!);
  assert.equal(neu.events.auftritt, null);
  lauf(neu, 3);
  assert.equal(zuschauer(neu).size, 0);
  w.power.blackout();
  let sek = 0;
  for (; w.events.auftritt && sek < 200; sek += 1) lauf(w, 1);
  assert.ok(sek < 110, `nach ${sek} s noch da`);
  lauf(w, 60);
  assert.equal(zuschauer(w).size, 0);
  w.power.failed.fill(false);
  w.hour = 9;
  lauf(w, 3);
  w.events.zeigt('tischgang');
  lauf(w, 12);
  w.hour = 14;
  lauf(w, 2);
  w.events.auftritt = null;
  lauf(w, 45);
  assert.equal(zuschauer(w).size, 0);
  assert.ok(w.people.list.every((p) => Number.isFinite(p.x)));
});

test('Tapp: Es bleibt stehen, geht von selbst wieder an und lässt den Strom in Ruhe', () => {
  const w = welt(10, false);
  lauf(w, 1);
  w.events.zeigt('rad');
  lauf(w, RADTAPP.aus - 1);
  const a = w.rad;
  lauf(w, 0.5);
  assert.ok(w.rad > a);
  lauf(w, 4);
  const b = w.rad;
  assert.equal(radlauf(w), 0);
  lauf(w, 5);
  assert.equal(w.rad, b);
  assert.ok(!w.power.out && !w.power.failed.some(Boolean));
  lauf(w, RADTAPP.dauer);
  assert.equal(w.events.auftritt, null);
  assert.equal(radlauf(w), 1);
  assert.ok(w.rad > b + 5);
  w.events.zeigt('turm');
  lauf(w, TURMTAPP.aus + 2);
  assert.equal(turmlicht(w), false);
  // Auch ein Abbruch schaltet es wieder ein.
  w.events.auftritt = null;
  assert.equal(turmlicht(w), true);
});
