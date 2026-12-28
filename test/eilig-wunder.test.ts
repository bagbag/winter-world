import { live, ready } from './eilig-welt.ts';
import assert from 'node:assert/strict';
import test from 'node:test';

for (const grund of ['brief', 'schlaf'] as const)
  test(`Wartet der Zug auf ihn, fährt er mit: ${grund}`, () => {
    const w = ready(), p = w.people.eilig;
    assert.ok(w.people.aufbruch(grund));
    live(w, grund === 'brief' ? 'einwurf' : 'schläft');
    w.people.grace = true;
    live(w, 'fort');
    assert.ok(!p.visible && w.rail.trains.some((t) => t.name === p.aboard), 'er sitzt in diesem Zug');
    live(w, 'zurück');
    assert.ok(p.visible && !p.aboard && !w.people.grace && w.people.misses === 0);
  });
