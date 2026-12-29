import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { WUERFEL, wurf, zahl } from '../src/regions/harzmeer/hafen/wuerfel.ts';
import { fassAn, griff } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';

const WORTE = ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'], hier = { x: 0, y: 0, z: 0 };

test('Der Satz nennt die Zahl, die der Würfel zeigt, und jeder dritte Wurf ist eine Sechs', () => {
  const w = new World(), gefallen = new Set<number>();
  for (let i = 1; i <= 90; i++) {
    const satz = fassAn(w, WUERFEL, hier, griffe.get(WUERFEL)!), n = wurf(w)!;
    assert.equal(n.nr, i);
    assert.ok(satz.startsWith(`Eine ${WORTE[n.zahl - 1]}!`), satz);
    if (i % 3 === 0) assert.equal(n.zahl, 6);
    // Auch wenn das Gedächtnis des Griffs voll ist, bleibt ein Wurf, was er war.
    const { tipps } = griff(w, WUERFEL);
    if (i % 3 === 2) assert.notEqual(zahl(tipps, tipps.length - 1), zahl(tipps, tipps.length - 2));
    gefallen.add(n.zahl);
    w.time += 0.37 + (i % 7) * 0.21;
  }
  assert.equal(gefallen.size, 6);
  w.time += 20;
  assert.equal(wurf(w), null);
});
