import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HERAUF, HINEIN, MERKT, PLATSCH, SITZT, SPRUNG, antwort, brunnen } from '../src/regions/stadt/burgruine/zisterne.ts';

const tipps = (...zeiten: number[]) => zeiten.map((zeit, i) => ({ zeit, nr: i + 1, wo: { x: 0, y: 0, z: 0 } }));
const bei = (zeiten: number[], t: number) => brunnen(tipps(...zeiten.filter((z) => z <= t)), t);

test('der Eimer springt nie, auch wenn jemand trommelt oder mittendrin wieder tippt', () => {
  for (const zeiten of [[0], [0, 0.2, 0.4, 0.6], [0, 4, 5, 9.3], [0, 3.6, 3.7, 12]]) {
    let vor = 0;
    for (let t = 0; t < 28; t += 1 / 60) {
      const { tief } = bei(zeiten, t);
      assert.ok(tief >= 0 && tief <= 1 && Math.abs(tief - vor) < 0.02, `${zeiten} bei ${t}: ${vor} → ${tief}`);
      vor = tief;
    }
    assert.equal(vor, 0, 'er steht nicht wieder auf dem Rand');
  }
});
test('es platscht erst nach drei Sekunden, und beim dritten Ball sitzt der Frosch oben', () => {
  assert.ok(PLATSCH - HINEIN >= 2.9);
  assert.equal(bei([0], PLATSCH - 0.01).nr, 0);
  const da = bei([0, 0.2, 0.4], 0.4 + PLATSCH + HERAUF + 0.5);
  assert.equal(antwort(da.nr), 'frosch');
  assert.ok(da.oben > 0 && da.tief === 0 && da.springt < 0);
});
test('der Frosch ist fort, bevor der Brunnen vergisst', () => assert.ok(PLATSCH + HERAUF + SITZT + SPRUNG < MERKT));
test('fällt der nächste Ball, während er sitzt, fährt er mit hinunter', () => {
  const zweiter = PLATSCH + HERAUF + 1;
  assert.ok(bei([0, zweiter], PLATSCH + HERAUF + SITZT + 0.1).springt < 0);
});
