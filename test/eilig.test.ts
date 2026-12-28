import { live, ready } from './eilig-welt.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Eile, Grund } from '../src/sim/people.ts';
import { STEP } from '../src/sim/world.ts';

const names = (list: [Eile['lage'], number][]) => list.map((l) => l[0]).filter((l) => l !== 'daheim' && l !== 'raus');

const WAYS: [Exclude<Grund, 'schuh'>, Eile['lage'][]][] = [['brief', ['brief', 'einwurf', 'rennt', 'verpasst', 'seufzt']], ['schlaf', ['früh', 'schläft', 'wacht', 'verpasst', 'seufzt']]];
for (const [grund, way] of WAYS)
  test(`Herr Eilig verpasst den Zug: ${grund}`, () => {
    const w = ready(), p = w.people.eilig, letters = w.market.letters, gone = w.rail.departures;
    assert.ok(w.people.aufbruch(grund));
    w.step(STEP);
    assert.ok(!w.people.aufbruch(grund), 'unterwegs hört er keinen zweiten Ruf');
    let rushed = false;
    const list = live(w, 'heim', () => (rushed ||= p.rush));
    assert.deepEqual(names(list), way);
    assert.equal(w.people.misses, 1);
    assert.equal(w.rail.departures, gone + 1, 'es ist dieser Zug, nicht der nächste');
    assert.equal(w.market.letters - letters, grund === 'brief' ? 1 : 0);
    assert.equal(rushed, grund === 'brief');
    assert.ok(!p.rush && p.hold === 'koffer' && !w.market.letterWho, 'nichts bleibt hängen');
    assert.ok(w.people.visits.rooms.get('stadt/bahnhof:bank')!.seats.every((s) => s !== p), 'der Platz auf der Bank ist wieder frei');
  });

test('Der Schuh dauert lange genug, um ihn zu sehen, und ohne Zug ruft ihn niemand', () => {
  const w = ready();
  assert.ok(!w.people.aufbruch('schuh'), 'es steht kein Zug da');
  w.people.auto = true;
  w.people.grund = 'schuh';
  const list = live(w, 'heim'), shoe = list.find((l) => l[0] === 'schuh')![1];
  assert.deepEqual(names(list), ['rennt', 'schuh', 'verpasst', 'seufzt']);
  // Ohne Halt am Überweg sind es gut vier Sekunden; ein Auto darf ihn zwei kosten.
  assert.ok(shoe > 1.5 && shoe < 6, `${shoe} s`);
});

test('Ohne auto kommt kein Fest von selbst', () => {
  const w = ready();
  w.day = 2;
  w.hour = 16.95;
  for (let i = 0; i < 120; i++) w.step(STEP);
  assert.ok(w.hour > 17 && !w.events.procession);
  assert.ok(w.events.trigger('laternen'));
});
