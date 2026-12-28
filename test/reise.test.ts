import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Person } from '../src/sim/people.ts';

// Nur die Regionen, zwischen denen gereist wird
const { lives } = await import('../src/regions/all-lives.ts');
for (const k of Object.keys(lives)) if (k !== 'klemmenau' && k !== 'glutwinkel') delete (lives as Record<string, unknown>)[k];
const { network } = await import('../src/regions/network.ts');
const { trips } = await import('../src/regions/reisen.ts');
const { SimPort } = await import('../src/sim/port.ts');
const { read, restore, snapshot } = await import('../src/sim/save.ts');
const { World } = await import('../src/sim/world.ts');
type W = InstanceType<typeof World>;

const DT = 1 / 20, SPOT = { x: 0, y: 0, z: 0 };
/** Beginnt um acht: Der erste Zug kommt nach fünf in Klemmenau an, Frau Toleranz ist mittags daheim. */
const start = (): W => {
  const w = new World(network.lines[0]!.trains);
  w.hour = 8;
  w.weather.auto = false;
  return w;
};
const until = (w: W, ok: () => boolean, hours: number, each?: () => void): void => {
  for (let t = 0; !ok(); t += DT) {
    assert.ok(t < hours * 27.5, `nach ${hours} Stunden noch nicht so weit`);
    w.step(DT);
    each?.();
  }
};
const travellers = (w: W): Person[] => trips.map((t) => w.people.list.find((p) => p.name === t.who)!);
/** Niemand ist verloren: Er ist zu sehen, sitzt im Zug oder ist hinter einer Tür. */
const placed = (p: Person): boolean => p.visible || p.aboard !== '' || p.within !== '' || p.inside;

test('Ohne Züge verreist niemand', () => {
  const w = new World();
  w.hour = 6;
  until(w, () => w.day > 1, 20, () => assert.equal(w.people.travel.away.size, 0));
});

test('Eine Reise: sichtbar warten, mitfahren, übernachten, heimkommen, und nie verschwindet jemand', () => {
  const w = start(), port = new SimPort(w, { touch: () => {}, puff: () => {} }, { panel: SPOT, levers: Array.from({ length: 5 }, () => SPOT), view: { min: 3, max: 166 } }), [p] = travellers(w) as [Person], seen = new Set<string>(), id = port.idOf(p);
  let x = p.x, z = p.z, out = false;
  until(w, () => out && !w.people.travel.away.has(p), 90, () => {
    const away = w.people.travel.away;
    assert.ok(away.size <= 2, 'mehr als zwei sind verreist');
    for (const q of away) assert.ok(placed(q), `${q.name} ist weg: ${q.note}`);
    if (away.has(p)) {
      // Einsteigen führt zur Wagenmitte, sonst geht es Schritt für Schritt.
      assert.ok(!out || Math.hypot(p.x - x, p.z - z) < 3, `${p.name} springt: ${p.note}`);
      out = true;
      if (p.visible && p.pose === 'steh' && p.hold === 'koffer' && p.note.startsWith('wartet')) seen.add('wartet');
      if (p.aboard) {
        const where = port.person(id)!.where;
        assert.ok(where.kind === 'fahrzeug' && where.vehicle === 'fahrzeug:express');
        assert.ok(port.vehicle('fahrzeug:express')!.aboard.includes(id));
        seen.add('fährt');
      }
      if (p.within === 'glutwinkel/kachelhaus') seen.add(p.awake ? 'zu Gast' : 'schläft dort');
    }
    [x, z] = [p.x, p.z];
  });
  assert.deepEqual([...seen].sort(), ['fährt', 'schläft dort', 'wartet', 'zu Gast']);
  assert.ok(p.inside || Math.hypot(p.x - p.home!.door[0], p.z - p.home!.door[1]) < 3, 'am Ende daheim');
});

const PHASES: readonly (readonly [string, (p: Person) => boolean])[] = [['am Halt', (p) => p.note.startsWith('wartet')], ['im Zug', (p) => p.aboard !== ''], ['zu Gast', (p) => p.within !== '']];
for (const [name, at] of PHASES) test(`Sturm, Stromausfall, Zeitsprung und Laden ${name}: Niemand geht verloren`, () => {
  const w = start(), [p] = travellers(w) as [Person], fine = () => assert.ok(placed(p), `${p.name} ist weg: ${p.note}`);
  until(w, () => w.people.travel.away.has(p) && at(p), 20);
  w.weather.set('sturm', 1e9);
  w.power.blackout();
  const over = w.time + 60;
  until(w, () => w.time > over, 6, fine);
  w.weather.set('klar', 1e9);
  // Gespeichert wird keine Reise: In der neuen Welt ist er daheim.
  const saved = read(JSON.parse(JSON.stringify(snapshot(w))))!, again = new World(network.lines[0]!.trains);
  restore(again, saved);
  const [q] = travellers(again) as [Person];
  again.step(DT);
  assert.ok(!again.people.travel.away.size && placed(q) && !q.aboard && q.within === '');
  // Drei Uhr nachts ist von jedem dieser Zustände weit genug weg, um als Zeitsprung zu gelten.
  w.hour = 3;
  until(w, () => w.hour > 4, 4, fine);
  assert.equal(w.people.travel.away.size, 0);
  assert.ok(p.inside && !p.awake && p.aboard === '' && p.lift === 0 && p.hold === '', `${p.name}: ${p.note}`);
});
