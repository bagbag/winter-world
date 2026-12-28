import assert from 'node:assert/strict';
import { test } from 'node:test';
import { umlaufTag } from './faehre-welt.ts';

const { ABFAHRTEN, LIEGT, UMLAUF, stand } = await import('../src/regions/harzmeer/fahrplan.ts');

test('Fahrplan: Der Kurs ist stetig, und jeder Halt liegt am Steg', () => {
  for (const ab of ABFAHRTEN) for (let h = ab - 0.1, vor = stand(h); h < ab + UMLAUF + 0.1; h += 0.002) {
    const f = stand(h);
    assert.ok(Math.hypot(f.x - vor.x, f.z - vor.z) < 0.4, `Sprung um ${h.toFixed(2)} Uhr`);
    if (f.halt) assert.ok(Math.hypot(f.x - LIEGT[f.halt][0], f.z - LIEGT[f.halt][1]) < 0.1);
    vor = f;
  }
});

void umlaufTag(0, 'Ebbe', 5.2);
