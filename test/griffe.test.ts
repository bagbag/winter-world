import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ThingId } from '../src/contract.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { sounds } from '../src/regions/all-sounds.ts';
import { Shown } from '../src/shown.ts';
import { griff } from '../src/sim/griffe.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { things } from '../src/world/places.ts';

const spot = { x: 200, y: 5, z: 30 }, GLOCKE: ThingId = 'ding:kirchenglocke';
const make = (shown: Shown) => new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array.from({ length: 5 }, () => spot), view: { min: 3, max: 166 } });
const lauf = (w: World, sec: number, je?: () => void): void => { for (let i = 0; i < sec * 30; i++) w.step(1 / 30), je?.(); };

test('jeder Griff sitzt irgendwo, wirkt und klingt', () => {
  const da = things.filter((t) => t.kind === 'griff').map((t) => t.id).sort(), klingt = new Set(Object.values(sounds).flatMap((s) => Object.keys(s.cues ?? {})));
  assert.deepEqual([...griffe.keys()].sort(), da);
  for (const id of da) assert.ok(klingt.has(id), `${id} ist stumm`);
});

test('schnelles Tippen springt nicht, danach ruht alles, und niemandes Tag ändert sich', () => {
  const a = new World(), b = new World(), port = make(new Shown(a));
  lauf(a, 15), lauf(b, 15);
  let vor = 0, i = 0, gedreht = 0;
  lauf(a, 14, () => {
    if (i++ < 90 && i % 5 === 1) assert.ok(port.ask({ kind: 'berühren', thing: GLOCKE }).ok);
    const { schwung } = griff(a, GLOCKE);
    assert.ok(Math.abs(schwung - vor) < 0.12 && schwung <= 1, `${vor} → ${schwung}`);
    vor = schwung;
    gedreht = Math.max(gedreht, a.people.list.filter((p) => p.blick && Math.abs(Math.sin((p.heading - p.goal) / 2)) > 0.2).length);
  });
  lauf(b, 14);
  assert.ok(gedreht > 0, 'niemand hat sich umgedreht');
  assert.equal(griff(a, GLOCKE).seit, Infinity);
  assert.equal(a.people.list.filter((p) => p.blick).length, 0);
  assert.equal(a.chronicle.entries.filter((e) => e.kind === 'griff').length, 1);
  const tag = (w: World) => w.people.list.map((p) => [p.name, p.x, p.z, p.pose, p.note, p.goal, p.visible]);
  assert.deepEqual(tag(a), tag(b));
});

test('eine Filmwelt lässt sich nicht anfassen', () => {
  const own = new World(), film = new World(), shown = new Shown(own), port = make(shown);
  shown.show(film);
  assert.equal(port.ask({ kind: 'berühren', thing: GLOCKE }).ok, false);
  assert.equal(griff(film, GLOCKE).seit, Infinity);
  assert.equal(griff(own, GLOCKE).seit, Infinity);
});
