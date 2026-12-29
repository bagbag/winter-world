import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HÄLT, KLEIN, KUGEL, SEKUNDEN, blase } from '../src/regions/glutwinkel/glasblaeserei/pusten.ts';
import { HÄUSER, hut, mütze } from '../src/regions/wollweiden/spinnerei/lupfen.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { fassAn, griff } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';

const wo = { x: 0, y: 0, z: 0 }, tippt = (zeiten: readonly number[]) => ({ tipps: zeiten.map((zeit, i) => ({ zeit, nr: i + 1, wo })) });

test('die Kugel wächst mit jedem Tipp, bekommt beim zweiten ein Gesicht und platzt beim dritten', () => {
  const g = tippt([0, 1, 2.5]);
  assert.equal(blase({ tipps: [] }, 5), null);
  assert.ok(blase(g, 0.9)!.r > 3 * KLEIN && blase(g, 0.9)!.gemalt < 0);
  assert.ok(blase(g, 2)!.gemalt > 0 && blase(g, 2)!.r > blase(g, 0.9)!.r);
  assert.ok(blase(g, 2.5 + HÄLT - 0.05)!.r > 1.3);
  const danach = blase(g, 2.5 + HÄLT + 0.05)!;
  assert.ok(danach.r < 0.01 && danach.geplatzt < 0.1);
  assert.ok(Math.abs(blase(g, 2.5 + SEKUNDEN - 1.5)!.r - KLEIN) < 0.01);
});
test('auch bei schnellem Tippen springt die Kugel nur beim Plopp', () => {
  const zeiten = Array.from({ length: 10 }, (_, i) => i * 0.3);
  let vor: number = KLEIN;
  for (let t = 0; t < 14; t += 1 / 60) {
    const b = blase({ tipps: tippt(zeiten).tipps.filter((q) => q.zeit <= t) }, t)!;
    assert.ok(b.r - vor < 0.2 && (vor - b.r < 0.13 || b.geplatzt < 0.03), `${t.toFixed(2)}: ${vor} → ${b.r}`);
    assert.ok(b.r < 1.8);
    vor = b.r;
  }
  assert.ok(Math.abs(vor - KLEIN) < 0.01);
});
test('beim zweiten Tipp grüßen alle Mützen, beim dritten rutscht nur diese über die Augen, danach sitzen alle wieder', () => {
  const w = new World(), [a, ...andere] = HÄUSER, id = mütze(a), lauf = (s: number): void => { for (let i = 0; i < s * 30; i++) w.step(1 / 30); };
  const tipp = (): void => void fassAn(w, id, wo, griffe.get(id)!);
  tipp(), lauf(1);
  assert.ok(hut(w, a, false)!.hut.kopf > 0.9);
  assert.ok(andere.every((h) => hut(w, h, false) === null));
  tipp(), lauf(1.6);
  assert.ok(HÄUSER.every((h) => hut(w, h, false)!.hut.kopf > 0.9));
  tipp();
  let vor = hut(w, a, true)!.hut.hoch, blind = 0;
  for (let i = 0; i < 180; i++) {
    lauf(1 / 30);
    const h = hut(w, a, true)?.hut;
    assert.ok(Math.abs((h?.hoch ?? 0) - vor) < 0.7, `${vor} → ${h?.hoch}`);
    vor = h?.hoch ?? 0;
    blind = Math.max(blind, h?.blind ?? 0);
  }
  lauf(0.2);
  assert.ok(blind > 0.9);
  assert.ok(HÄUSER.every((h) => hut(w, h, false) === null));
  assert.equal(griff(w, id).mal, 0);
  assert.equal(griff(w, KUGEL).mal, 0);
});
