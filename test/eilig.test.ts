import { live, ready } from './eilig-welt.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Eile, Grund } from '../src/sim/people.ts';
import { STEP } from '../src/sim/world.ts';

const names = (list: [Eile['lage'], number][]) => list.map((l) => l[0]).filter((l) => l !== 'daheim' && l !== 'raus');

const WAYS: [Exclude<Grund, 'schuh'>, Eile['lage'][]][] = [['brief', ['brief', 'einwurf', 'schreck', 'rennt', 'verpasst', 'seufzt']], ['schlaf', ['früh', 'schläft', 'wacht', 'verpasst', 'seufzt']]];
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
  let blind = 0, open = false;
  const gone = w.rail.departures;
  const p = w.people.eilig, list = live(w, 'heim', () => {
    if (p.pose === 'geh' && p.rush) open ||= p.senkel === 'offen';
    if (p.pose === 'schuh' && w.rail.departures > gone) blind += STEP;
  }), shoe = list.find((l) => l[0] === 'schuh')![1];
  assert.ok(open && p.senkel === 'zu', 'rennt mit offenem Schuh und geht mit einer Schleife heim');
  assert.deepEqual(names(list), ['rennt', 'schuh', 'schreck', 'verpasst', 'seufzt']);
  assert.ok(Math.abs(blind - 1.8) < 0.1, `der Zug rollt schon ${blind} s, und er bindet noch`);
  // Ohne Halt am Überweg sind es gut vier Sekunden; ein Auto darf ihn zwei kosten. Dazu knapp zwei, in denen er nichts merkt.
  assert.ok(shoe > 3.3 && shoe < 7.8, `${shoe} s`);
});

test('Im Dunkeln trägt er ein Licht, und auf seiner Runde sitzt er sofort im Zug', () => {
  const w = ready(), p = w.people.eilig, { misses } = w.people;
  assert.ok(w.people.aufbruch('runde'));
  w.step(STEP);
  assert.deepEqual([w.people.eile.lage, p.visible, p.inside, !!p.aboard], ['fort', false, false, true]);
  assert.deepEqual(names(live(w, 'heim')), ['fort', 'zurück']);
  assert.ok(p.visible && !p.aboard && w.people.misses === misses);
  live(w, 'daheim');
  assert.ok(!p.licht);
  w.hour = 20;
  w.events.trigger('stromausfall');
  for (let i = 0; i < 300 && w.power.level[2]! > 0.5; i++) w.step(STEP);
  assert.ok(w.power.level[2]! <= 0.5, 'der Strom ist fort');
  w.people.aufbruch('schlaf');
  w.step(STEP);
  assert.ok(p.licht && p.hold === 'koffer');
});

test('Ohne auto kommt kein Fest von selbst', () => {
  const w = ready();
  w.day = 2;
  w.hour = 16.95;
  for (let i = 0; i < 120; i++) w.step(STEP);
  assert.ok(w.hour > 17 && !w.events.procession);
  assert.ok(w.events.trigger('laternen'));
});
