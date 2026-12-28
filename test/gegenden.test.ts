import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOORS } from '../src/advent.ts';
import { jetzt } from '../src/regions/all-jetzt.ts';
import { network } from '../src/regions/network.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { regionAt, regionId } from '../src/world/table/regions.ts';

/* Was Karte, Kalender und Heft über die neun Gegenden sagen. Eine Welt für alle, sie wird nur gelesen. */
const spot = { x: 200, y: 5, z: 30 }, w = new World(network.lines[0]!.trains);
const port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array.from({ length: 5 }, () => spot), view: { min: 3, max: 166 } });

test('Jede Gegend hat zu jeder Tageszeit einen Satz, und er stimmt', () => {
  for (const hour of [2, 5, 13, 18, 23]) {
    port.ask({ kind: 'stunde', hour });
    for (let i = 0; i < 60; i++) {
      port.tick();
      w.step(1 / 30);
    }
    port.tick();
    for (const r of port.atlas.regions) {
      const { who, text } = port.busy(r.id), key = r.id.slice(7);
      assert.ok(text, `${r.name} um ${hour} Uhr`);
      if (who) {
        const it = w.people.list.find((p) => port.idOf(p) === who)!;
        assert.ok(it.visible && (regionAt(it.x, it.z) === key || it.circle.region === key), `${r.name} um ${hour} Uhr: ${it.name} ist nicht da`);
      }
      const home = w.people.list.filter((p) => p.circle.region === key);
      if (text === 'Alle schlafen. Bitte leise.') assert.ok(home.length && home.every((p) => p.inside && !p.awake), `${r.name} um ${hour} Uhr: Jemand ist wach`);
    }
  }
});

test('Was gerade geschieht, hat eine eigene Kennung und einen Ort, und jede Gegend trägt etwas bei', () => {
  assert.equal(new Set(jetzt.map((q) => q.id)).size, jetzt.length);
  const lands = new Set(jetzt.map((q) => { const at = port.locate(q.at); assert.ok(at, `${q.id}: ${q.at} fehlt`); return regionId(regionAt(...at)); }));
  assert.equal(lands.size, port.atlas.regions.length);
});

test('Hinter den Kalendertüren und Funden liegt jede Gegend', () => {
  const lands = port.atlas.regions.map((r) => r.id);
  const doors = new Set<string>(DOORS.flatMap((d) => (d.view ? [regionId(regionAt(d.view[0], d.view[1]))] : [])));
  const finds = new Set(port.atlas.finds.map((f) => port.atlas.places.find((p) => p.id === f.ref)!.region));
  for (const r of lands) assert.ok(doors.has(r) && finds.has(r), r);
  assert.equal(port.atlas.finds.length, 14);
});
