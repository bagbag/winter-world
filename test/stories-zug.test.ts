// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { schal, schalbild } from '../src/sim/stories/schal.ts';
import { mit, run, through, told, world } from './stories-welt.ts';

test('Der fertige Schal fährt mit dem Zug und wird am Morgen getragen', () => {
  const w = mit(world(), 'fertig', { länge: 1, gemeldet: 12 });
  let max = 0;
  assert.ok(run(w, 500, () => {
    max = Math.max(max, schalbild(w).eingeholt);
    return w.stories.get(schal).state === 'unterwegs';
  }), 'ein Zug hält in Masche');
  assert.ok(max > 0.9, 'er rollt sich ein, bevor der Zug fährt');
  assert.equal(schalbild(w).länge, 0);
  assert.ok(run(w, 500, () => w.stories.get(schal).state === 'angekommen'), 'der Zug kommt an');
  assert.equal(w.stories.get(schal).facts.schneemann, 0);
  // Am selben Tag noch nicht, auch wenn der Zug früh kam
  w.hour = 19.5;
  run(w, 1);
  assert.equal(w.stories.get(schal).facts.schneemann, 0);
  w.day++;
  w.hour = 6.9;
  run(w, 1);
  assert.equal(w.stories.get(schal).facts.schneemann, 0);
  w.hour = 7.1;
  run(w, 1);
  assert.equal(w.stories.get(schal).facts.schneemann, 1);
  assert.deepEqual(told(w, schal.id).slice(-2), ['unterwegs', 'schneemann']);
});

test('Jeder dritte Schal verhakt sich und wird kürzer, solange der Zug zieht', () => {
  const w = mit(world(), 'fertig', { länge: 1, gemeldet: 12, fertig: 2 });
  assert.ok(run(w, 500, () => schalbild(w).faden !== null));
  assert.equal(schalbild(w).eingeholt, 0);
  run(w, 10);
  const { länge } = schalbild(w);
  assert.ok(länge < 0.9 && länge > 0.4, String(länge));
  // Mittendrin gesichert und geladen
  const z = through(w);
  assert.equal(z.stories.get(schal).facts.länge, länge);
  assert.ok(run(z, 15, () => z.stories.get(schal).state === 'gerissen'));
  assert.ok(schalbild(z).faden);
  run(z, 7);
  assert.equal(z.stories.get(schal).state, 'strickt');
  assert.ok(Math.abs(z.stories.get(schal).facts.länge - 0.4) < 0.02);
  assert.equal(schalbild(z).faden, null);
  assert.equal(told(z, schal.id).at(-1), 'verhakt');
});

test('Die Schals gehen reihum', () => {
  const seen: number[] = [];
  let f = { schneemann: 0, pinzette: 0, zwinge: 0 };
  for (let i = 0; i < 4; i++) {
    const w = mit(world(), 'fertig', { länge: 1, gemeldet: 12, ...f });
    assert.ok(run(w, 500, () => w.stories.get(schal).state === 'lädt'));
    const { für } = w.stories.get(schal).facts;
    seen.push(für);
    f = { ...f, [(['schneemann', 'pinzette', 'zwinge'] as const)[für]!]: 1 };
  }
  assert.deepEqual(seen, [0, 1, 2, 0]);
});

test('Stromausfall: Der Schal bleibt liegen, bis wieder ein Zug hält', () => {
  const w = mit(world(), 'fertig', { länge: 1, gemeldet: 12 });
  assert.ok(w.power.blackout());
  run(w, 60);
  assert.ok(run(w, 500, () => w.stories.get(schal).state === 'unterwegs'));
});
