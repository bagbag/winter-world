import assert from 'node:assert/strict';
import { test } from 'node:test';
import { life, only, plan, probe, until } from './lives-welt.ts';
import type { Life, RegionLife } from '../src/regions/contract.ts';
import { addLife } from '../src/sim/lives.ts';
import { HOME } from '../src/sim/visit.ts';
import { World } from '../src/sim/world.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);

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
