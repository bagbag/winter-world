import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ThingId } from '../src/contract.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { sounds } from '../src/regions/all-sounds.ts';
import { Shown } from '../src/shown.ts';
import { EIGEN } from '../src/regions/klemmenau/dienst.ts';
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

test('jeder Griff antwortet sofort, überrascht beim Wiederholen und ruht danach', () => {
  const w = new World(), port = make(new Shown(w));
  lauf(w, 1);
  const sagt = new Map<ThingId, Set<string>>();
  for (let i = 0; i < 7; i++) {
    for (const id of griffe.keys()) {
      const a = port.ask({ kind: 'berühren', thing: id });
      assert.ok(a.text, `${id} sagt nichts`);
      sagt.set(id, (sagt.get(id) ?? new Set()).add(a.text));
    }
    lauf(w, 0.2);
    for (const id of griffe.keys()) assert.ok(griff(w, id).mal === 0 || griff(w, id).schwung > 0, `${id} regt sich nicht`);
  }
  for (const [id, s] of sagt) assert.ok(s.size > 1, `${id} sagt immer dasselbe`);
  lauf(w, Math.max(...[...griffe.values()].map((g) => g.sekunden)));
  for (const id of griffe.keys()) assert.equal(griff(w, id).seit, Infinity, `${id} ruht nicht`);
});

test('eine Filmwelt lässt sich nicht anfassen, auch nicht mit Hebel, Weiche und Schneeball', () => {
  const own = new World(), film = new World(), shown = new Shown(own), port = make(shown);
  shown.show(film);
  const { route } = film.rail;
  for (const id of [...griffe.keys(), 'ding:hebel-1', 'ding:weiche-bahnhof'] as ThingId[]) assert.equal(port.ask({ kind: 'berühren', thing: id }).ok, false, id);
  assert.equal(port.ask({ kind: 'werfen', at: spot, on: null }).ok, false);
  for (const w of [film, own]) {
    assert.ok([...griffe.keys()].every((id) => griff(w, id).seit === Infinity));
    assert.ok(!w.power.failed.some(Boolean));
    assert.equal(w.people.snowballs.length, 0);
  }
  assert.equal(film.rail.route, route);
  shown.show(own);
  assert.ok(port.ask({ kind: 'berühren', thing: 'ding:hebel-1' }).ok);
});

test('was der Hauptschalter ausknipst, schaltet Ohmke auch nachts wieder ein', () => {
  const w = new World(), port = make(new Shown(w));
  // Um halb elf ist Ohmke daheim, kurz darauf schläft sie.
  w.hour = 22.5;
  lauf(w, 20);
  assert.ok(port.ask({ kind: 'berühren', thing: 'ding:hauptschalter' }).ok);
  lauf(w, 2);
  assert.ok(w.power.level[EIGEN]! < 0.1, 'es ist nicht dunkel');
  // Der Griff ruht längst wieder, das Licht fehlt noch: Dann behauptet er nicht, er hätte es gerade gelöscht.
  lauf(w, 4);
  assert.equal(griff(w, 'ding:hauptschalter').seit, Infinity);
  assert.match(port.ask({ kind: 'berühren', thing: 'ding:hauptschalter' }).text ?? '', /schon dunkel/);
  let t = 0;
  while (w.power.failed[EIGEN] && t++ < 240) lauf(w, 1);
  assert.ok(t < 240, 'niemand repariert');
  assert.deepEqual(w.power.failed.filter(Boolean), []);
});
