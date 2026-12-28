import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PersonId } from '../src/contract.ts';
import { dort } from '../src/regions/wollweiden/dort.ts';
import { leuchtturm } from '../src/sim/stories/leuchtturm.ts';
import { schal } from '../src/sim/stories/schal.ts';
import { vorlaeufig } from '../src/sim/stories/vorlaeufig.ts';
import { port, run, through, told, world } from './stories-welt.ts';

test('Der Schal wächst nur, solange Mutter Masche wirklich strickt', () => {
  const w = world();
  w.hour = 12.5;
  let da = 0, fort = 0, last = w.stories.get(schal).facts.länge;
  run(w, 90, () => {
    const l = w.stories.get(schal).facts.länge;
    if (dort(w, 'wollweiden/spinnerei:strickbank')) da += l - last;
    else fort += l - last;
    last = l;
    return false;
  });
  assert.ok(da > 0.01, `gestrickt ${da}`);
  assert.equal(fort, 0);
});

test('Vorläufig: ein Haus in drei Tagen, jede Stufe einmal, auch wenn die Uhr zurückgeht', () => {
  const w = world(), hours = [[1, 15.2], [1, 17], [2, 9], [2, 18], [3, 9], [3, 13], [3, 18], [4, 18]] as const;
  for (const [d, h] of hours) {
    w.day = d;
    w.hour = h;
    w.stories.step(0);
    w.stories.step(0);
  }
  const all = told(w, vorlaeufig.id);
  assert.ok(all.includes('strich') && all.includes('fertig') && all.includes('pappe'), all.join());
  assert.ok(new Set(w.stories.save()[vorlaeufig.id]!.beats.map((b) => b.what + b.n)).size === all.length, 'nichts doppelt');
  w.hour = 1;
  w.stories.step(0);
  w.hour = 18;
  w.stories.step(0);
  assert.equal(told(w, vorlaeufig.id).length, all.length);
});

test('Nach langer Abwesenheit gibt es höchstens zwei Kapitel, und die Zeitung kennt sie', () => {
  const w = world();
  run(w, 2);
  const before = told(w, vorlaeufig.id).length, z = through(w);
  z.day += 900;
  z.stories.away(900);
  assert.ok(told(z, vorlaeufig.id).length - before <= 2);
  assert.equal(z.stories.get(schal).state, 'fertig');
  assert.deepEqual(told(z, schal.id), ['fertig']);
  z.chronicle.print();
  const p = port(z);
  p.print();
  assert.ok(p.papers()[0]!.items.concat(p.papers()[0]!.lead).some((i) => i.story === schal.id));
});

test('Das Heft zeigt nur Geschehenes, mit Leuten und Orten, die es gibt', () => {
  const w = world(), p = port(w);
  assert.deepEqual(p.stories(), []);
  let news = 0;
  p.on((e) => void (e.kind === 'geschichte' && news++));
  run(w, 1);
  const [s] = p.stories();
  assert.equal(p.stories().length, 1);
  assert.equal(s!.id, vorlaeufig.id);
  assert.equal(s!.who.length, 3);
  assert.ok(s!.beats.every((b) => b.at?.startsWith('ort:')));
  assert.equal(news, 1);
  const skizze = p.person(s!.who[0] as PersonId);
  assert.equal(skizze!.story, vorlaeufig.id);
});

test('Gleicher Anfang, gleicher Verlauf', () => {
  const [a, b] = [world(), world()];
  for (const w of [a, b]) run(w, 40);
  assert.deepEqual(a.stories.save(), b.stories.save());
});

test('Ohne Harzmeer ruht der Leuchtturm und behält seinen Stand', () => {
  const w = world(), saved = { [leuchtturm.id]: { state: 'gekränkt', since: 3, facts: {}, beats: [{ day: 1, hour: 6, what: 'leserbrief', n: 0 }] } };
  w.stories.load(saved);
  w.day += 5;
  w.stories.away(5);
  assert.deepEqual(w.stories.save()[leuchtturm.id], saved[leuchtturm.id]);
});

test('Stehen alle acht Häuser, holt der Wind eines, dann beginnt es dort von vorn', () => {
  const w = world();
  w.day = 11;
  w.hour = 16;
  w.stories.step(0);
  for (let h = 16; h < 48; h += 0.05) {
    w.day = 11 + Math.floor(h / 24);
    w.hour = h % 24;
    w.stories.step(0);
  }
  assert.deepEqual(told(w, vorlaeufig.id).slice(-3), ['wind', 'strich', 'gerippe']);
  assert.equal(told(w, vorlaeufig.id).filter((k) => k === 'wind').length, 1);
});

test('Jedes Kapitel führt an einen Ort, den es gibt', () => {
  const w = world(), { places } = port(w).atlas;
  for (const t of [schal, vorlaeufig]) for (const [k, b] of Object.entries(t.beats)) assert.ok(places.some((p) => p.id === b.at), `${t.id} ${k}: ${b.at}`);
});
