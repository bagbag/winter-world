// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, World, network, placed, start, travellers, until } from './reise-welt.ts';
import type { Person } from '../src/sim/people.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';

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
