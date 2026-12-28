import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import type { Life, RegionLife, RegionPlan } from '../src/regions/contract.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { HOME } from '../src/sim/visit.ts';
import { World } from '../src/sim/world.ts';
import { addRegion, quarterOf } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

const shell = { ry: 0, w: 4, d: 4, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn' } as const;
const plan: RegionPlan = {
  key: 'harzmeer', places: [],
  plots: [{ id: 'harzmeer/probe', name: 'Probe', ground: [], gates: { kai: [10, 97] }, power: 'Harzmeer', offers: [], budget: { triangles: 1, near: 1, moving: 1, calls: 1, lamps: 1, people: 1, ms: 1 } }],
  districts: { 'harzmeer/probe': {
    places: [], houses: [{ ...shell, key: 'krug', x: 10, z: 92, name: 'Probekrug' }, { ...shell, key: 'kate', x: 22, z: 92, name: 'Probekate' }],
    walk: { nodes: { platz: [16, 98], insel: [40, 120] }, links: [{ a: 'kai', b: 'platz' }, { a: 'platz', b: 'tür:kate' }] },
  } },
};
const FIX = [18, 100] as const;
const probe: Life = {
  people: [
    { name: 'Probe-Ohm', home: 'kate', coat: 0.1, day: [{ hour: 6, text: 'steht auf', at: HOME }, { hour: 8, text: 'geht herum', visit: ['sitzen', 'essen'] }, { hour: 21, text: 'schläft', at: HOME, asleep: true }] },
    { name: 'Probe-Eda', home: 'krug', coat: 0.4, day: [{ hour: 7, text: 'steht am Kai', at: 'kai' }, { hour: 11, text: 'geht herum', visit: ['sitzen', 'essen'] }, { hour: 22, text: 'schläft', at: HOME, asleep: true }] },
    { name: 'Probe-Uwe', home: 'krug', kind: 'kind', coat: 0.8, day: [{ hour: 7, text: 'geht herum', visit: ['sitzen', 'essen'] }, { hour: 20, text: 'schläft', at: HOME, asleep: true }] },
    { name: 'Probe-Isa', home: 'kate', coat: 0.6, day: [{ hour: 5, text: 'sägt', visit: 'harzmeer/probe:werkbank' }, { hour: 20, text: 'schläft', at: HOME, asleep: true }] },
  ],
  offers: [
    { id: 'harzmeer/probe:bank', kind: 'sitzen', node: 'platz', room: [{ at: [15, 99], face: [15, 104] }, { at: [15.8, 99], face: [15.8, 104] }], stay: [10, 30], notes: ['ruht'] },
    { id: 'harzmeer/probe:stube', kind: 'essen', node: 'tür:krug', inside: 'krug', room: 4, stay: [10, 30], notes: ['isst'] },
    { id: 'harzmeer/probe:werkbank', kind: 'helfen', node: 'kai', room: [{ at: [8, 98], face: [8, 90] }], stay: [900, 900], roofed: true, appeal: () => 0, notes: ['sägt'] },
  ],
};
const life: RegionLife = { key: 'harzmeer', repair: { who: 'Probe-Ohm', node: 'platz', stand: { at: FIX, face: [18, 104] }, note: 'flickt', done: 'Probe-Ohm hat es geflickt.' }, districts: { 'harzmeer/probe': probe } };
const only = (l: Life, repair?: RegionLife['repair']): RegionLife => ({ key: 'harzmeer', ...(repair && { repair }), districts: { 'harzmeer/probe': l } });
const until = (w: World, day: number, hour: number, each?: () => void): void => {
  for (let i = 0; w.day * 24 + w.hour < day * 24 + hour; i++) {
    w.step(1 / 30);
    if (i % 30 === 0) each?.();
  }
};
/** Ein Tag mit Stromausfall in der Nacht und Zeitsprung am Vormittag; festgehalten wird, wer zur Stadt gehört. */
const day = (w: World): string[] => {
  const out: string[] = [], town = w.people.list.filter((p) => p.circle.region === 'stadt');
  const note = () => void out.push(`${w.day}/${w.hour.toFixed(2)} ${w.power.failed.slice(0, 6)} ${town.map((p) => [p.name, p.x, p.z, p.pose, p.hold, p.aim, p.note, p.within].join()).join(';')}`);
  until(w, 2, 2, note);
  assert.ok(w.power.blackout());
  until(w, 2, 10, note);
  w.hour = 14;
  until(w, 2, 21, note);
  return out;
};

test('Neue Bewohner ändern nichts an den Leuten der Stadt, auch nicht bei Stromausfall und Zeitsprung', () => {
  const before = day(new World());
  addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
  const w = new World();
  addLife(w.people, plan, life);
  const after = day(w), at = before.findIndex((s, i) => s !== after[i]);
  assert.equal(at, -1, `ab ${after[at]?.slice(0, 7)} ist etwas anders`);
  assert.equal(after.length, before.length);
});

test('Bewohner leben ihren Tag, bleiben unter sich und arbeiten unter Dach auch bei Sturm', () => {
  const w = new World();
  addLife(w.people, plan, life);
  const own = w.people.list.filter((p) => p.circle.region === 'harzmeer'), seen = new Set<string>(), who = (n: string): Person => own.find((p) => p.name === n)!;
  assert.equal(own.length, 4);
  until(w, 2, 12, () => own.forEach((p) => p.aim && seen.add(p.aim)));
  assert.deepEqual([...seen].sort(), ['harzmeer/probe:bank', 'harzmeer/probe:stube', 'harzmeer/probe:werkbank']);
  assert.ok(own.every((p) => p.z > 88 && Math.abs(p.x) < 40), 'niemand läuft in die Stadt');
  w.weather.set('sturm', 60);
  until(w, 2, 13);
  assert.equal(w.weather.kind, 'sturm');
  assert.equal(who('Probe-Isa').note, 'sägt');
  assert.equal(w.people.visits.at('harzmeer/probe:bank').length, 0);
});

test('Fällt nachts der Strom aus, steht der Zuständige auf und schaltet sein Viertel wieder ein', () => {
  const q = quarterOf('harzmeer'), w = new World(), alone = new World();
  addLife(w.people, plan, life);
  addLife(alone.people, plan, only(probe));
  until(w, 2, 1);
  const ohm = w.people.list.find((p) => p.name === 'Probe-Ohm')!;
  assert.ok(ohm.inside && !ohm.awake);
  w.power.blackout();
  until(w, 2, 1.2);
  assert.ok(w.power.failed[q]);
  let near = Infinity;
  until(w, 2, 3, () => (near = Math.min(near, Math.hypot(ohm.x - FIX[0], ohm.z - FIX[1]))));
  assert.ok(near < 0.1, 'er war dort');
  assert.ok(!w.power.failed[q]);
  until(w, 2, 5);
  assert.ok(ohm.inside && !ohm.awake, 'danach schläft er weiter');
  alone.power.blackout();
  until(alone, 1, 16);
  assert.ok(!alone.power.failed[q], 'ohne jemanden, der repariert, fällt nichts aus');
});

test('Was nicht zusammenpasst, bricht beim Start mit Meldung ab', () => {
  const { people } = new World(), [ohm] = probe.people!, offers = probe.offers!;
  const bad = (l: RegionLife, m: RegExp): void => assert.throws(() => addLife(people, plan, l), m);
  assert.throws(() => addLife(people, undefined, life), /all-plans/);
  bad(only({ people: [{ ...ohm!, name: 'A', home: 'schloss' }] }), /Haus „schloss“/);
  bad(only({ people: [{ ...ohm!, name: 'A', day: [{ hour: 6, text: '', at: 'mond' }] }] }), /Wegpunkt „mond“/);
  bad(only({ people: [{ ...ohm!, name: 'A', day: [{ hour: 6, text: '', at: 'insel' }] }] }), /kein Weg/);
  bad(only({ people: [{ ...ohm!, name: 'A', day: [{ hour: 6, text: '', visit: 'harzmeer/probe:nichts' }] }] }), /gibt es nicht/);
  bad(only({ people: [{ ...ohm!, name: 'Herr Eilig' }] }), /gibt es schon/);
  bad(only({ offers: [{ ...offers[0]!, id: 'stadt/see:probe' }] }), /beginnt mit/);
  bad(only({}, life.repair), /wohnt hier aber nicht/);
});

test('Ein Tagesplan darf mit der Nachtschicht anfangen, sonst nicht rückwärts springen', () => {
  const night = (...hours: number[]): Life => ({
    offers: [
      { id: 'harzmeer/probe:ofen', kind: 'helfen', node: 'platz', room: [{ at: [17, 99], face: [17, 104] }], stay: [900, 900], roofed: true, appeal: () => 0, notes: ['heizt'] },
      { id: 'harzmeer/probe:tor', kind: 'helfen', node: 'kai', room: [{ at: [9, 98], face: [9, 90] }], stay: [900, 900], roofed: true, appeal: () => 0, notes: ['wacht'] },
    ],
    people: [{ name: 'Probe-Nacht', home: 'krug', coat: 0.3, day: hours.map((hour, i) => (i === 0 ? { hour, text: 'heizt', visit: 'harzmeer/probe:ofen' } : i === 1 ? { hour, text: 'wacht', visit: 'harzmeer/probe:tor' } : { hour, text: 'schläft', at: HOME, asleep: true })) }],
  });
  const seen = (...hours: number[]): string[] => {
    const w = new World();
    addLife(w.people, plan, only(night(...hours)));
    const p = w.people.list.find((q) => q.name === 'Probe-Nacht')!;
    return [[1, 23.5], [2, 2], [2, 4.5], [2, 12], [2, 23.5]].map(([d, h]) => (until(w, d!, h!), p.aim ?? (p.inside ? 'daheim' : 'unterwegs')));
  };
  const [ofen, tor] = ['harzmeer/probe:ofen', 'harzmeer/probe:tor'];
  assert.deepEqual(seen(22, 3, 9), [ofen, ofen, tor, 'daheim', ofen]);
  assert.throws(() => addLife(new World().people, plan, only(night(22, 3, 1))), /Probe-Nacht.*22, 3, 1/);
  assert.throws(() => addLife(new World().people, plan, only(night(9, 12, 10))), /Probe-Nacht/);
});

test('Nach einem Zeitsprung ist man am offenen Ort sofort, zum geschlossenen geht man los', () => {
  const jump = (hours: readonly [number, number], step: Pick<NonNullable<Life['people']>[number], 'day'>['day'][number], to: number, after: number): string | null => {
    const w = new World();
    addLife(w.people, plan, only({
      offers: [{ id: 'harzmeer/probe:bude', kind: 'essen', node: 'kai', room: [{ at: [9, 98], face: [9, 90] }], stay: [900, 900], hours, notes: ['isst'] }],
      people: [{ name: 'Probe-Sprung', home: 'kate', coat: 0.3, day: [{ hour: 6, text: 'steht auf', at: HOME }, step, { hour: 21, text: 'schläft', at: HOME, asleep: true }] }],
    }));
    const p = w.people.list.find((q) => q.name === 'Probe-Sprung')!;
    until(w, 1, 8.5);
    w.hour = to;
    until(w, 1, after);
    return p.visible ? p.note : null;
  };
  // Zu Fuß käme man erst nach Ladenschluss an.
  assert.equal(jump([9, 12.4], { hour: 9, text: 'hat Hunger', visit: ['essen'] }, 12, 12.2), 'isst');
  // Nur kurz offen: Wer rechtzeitig losgeht, kehrt nicht wieder um.
  assert.equal(jump([12, 12.4], { hour: 12, text: 'hat Hunger', visit: 'harzmeer/probe:bude' }, 9, 12.35), 'isst');
  // Auf dem Weg zu einem Termin, der erst um drei beginnt
  assert.equal(jump([15, 20], { hour: 15, text: 'geht essen', visit: 'harzmeer/probe:bude' }, 14.95, 16), 'isst');
});
