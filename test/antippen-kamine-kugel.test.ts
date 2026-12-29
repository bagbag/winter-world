import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { RÄDER, SEKUNDEN as WACH, ding, einsatz, kamin, lied } from '../src/regions/glutwinkel/grosser-ofen/kronkorken.ts';
import { KUGEL, OBEN, PLATZT, SEKUNDEN, STEHT, boden, kugeln, locke, schneemann } from '../src/regions/streichholzwald/land/kugel.ts';
import { GRUND, SPAN } from '../src/regions/streichholzwald/land/lage.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';
import { heightAt } from '../src/world/layout.ts';

const lauf = (w: World, s: number, je?: () => void): void => { for (let i = 0; i < s * 30; i++) w.step(1 / 30), je?.(); };
const tippt = (w: World, id: typeof KUGEL, y = 0): string => fassAn(w, id, { x: 0, y, z: 0 }, griffe.get(id)!);

test('erst wenn alle vier Kronkorken wach sind, spielen die Kamine, und danach geht es von vorn', () => {
  const w = new World();
  for (const runde of [1, 2]) {
    for (const [i, { rad }] of RÄDER.entries()) {
      assert.equal(lied(w), null, `Runde ${runde}`);
      tippt(w, ding(rad)), lauf(w, 0.5);
      assert.ok(kamin(w, i).stöße.length === 1 && kamin(w, i).wach > 0.9);
    }
    assert.ok(lied(w)! > 0);
    const bläst = RÄDER.map(() => 0), an = RÄDER.map(() => 0);
    lauf(w, 8, () => RÄDER.forEach((_, i) => { const n = kamin(w, i).stöße.filter((s) => s.kraft === 0.9 && s.t < 0.04).length; if (n && !an[i]) bläst[i]!++; an[i] = n; }));
    assert.deepEqual(bläst, RÄDER.map((_, i) => einsatz(i).length));
    lauf(w, WACH);
    RÄDER.forEach((_, i) => assert.deepEqual(kamin(w, i), { stöße: [], dreh: 0, wach: 0, wiegt: 0 }));
  }
});
test('Kugeln rollen ohne Sprung bis in den Schnee, die Locke weicht aus, und aus dem Rennen wird ein Schneemann', () => {
  assert.ok(Math.abs(heightAt(SPAN.x, SPAN.z) - GRUND) < 0.1);
  const w = new World(), b = boden(heightAt), fuß = heightAt(SPAN.x, SPAN.z), vor = new Map<string, readonly number[]>();
  let lag = locke(w, b), weg = 0, haube = 0;
  const ruhig = (): void => {
    for (const k of kugeln(w, b, fuß)) {
      const id = `${k.nr}${k.art}`, a = vor.get(id);
      if (a) assert.ok(Math.hypot(k.wo[0] - a[0]!, k.wo[1] - a[1]!, k.wo[2] - a[2]!) < 1.6, `${id} springt: ${a} → ${k.wo}`);
      assert.ok(k.wo[1] - k.r * 0.95 > b(k.wo[0], k.wo[2]) - 0.05, `${id} steckt im Boden`);
      vor.set(id, k.wo);
    }
    const l = locke(w, b);
    assert.ok(Math.hypot(l.x - lag.x, l.y - lag.y, l.z - lag.z) < 0.75, 'die Locke springt');
    weg = Math.max(weg, Math.abs(l.x)), haube = Math.max(haube, l.haube), lag = l;
  };
  tippt(w, KUGEL, 9), lauf(w, PLATZT + 3, ruhig);
  assert.ok(weg > 1.8 && Math.abs(lag.x) < 0.01 && haube === 0);
  tippt(w, KUGEL, 9), lauf(w, PLATZT + 3.5, ruhig);
  assert.ok(haube > 0.9);
  tippt(w, KUGEL, 9), lauf(w, OBEN + 2, ruhig);
  assert.ok(schneemann(w) !== null && lag.y > 2);
  lauf(w, STEHT - OBEN - 2 + 1, ruhig);
  assert.equal(schneemann(w), null);
  lauf(w, SEKUNDEN);
  assert.deepEqual(kugeln(w, b, fuß), []);
  assert.deepEqual([lag.x, lag.y, lag.z].map((v) => Math.round(v * 100)), [0, 0, 0]);
});
test('ein laufendes Lied fängt nicht von vorn an, und die Augen bleiben beim Weitertippen offen', () => {
  const w = new World(), rot = ding('rot');
  tippt(w, rot), lauf(w, 9);
  for (const { rad } of RÄDER) if (rad !== 'rot') tippt(w, ding(rad));
  lauf(w, 4);
  const vor = lied(w)!;
  assert.ok(vor > 3.9);
  tippt(w, rot), lauf(w, 0.1);
  assert.ok(lied(w)! > vor);
  const z = new World();
  tippt(z, rot), lauf(z, 1), tippt(z, rot), lauf(z, 1 / 30);
  assert.ok(kamin(z, RÄDER.findIndex((r) => r.rad === 'rot')).wach > 0.9);
});
for (const pause of [0.3, 1, 2.2]) test(`auch bei einem Tipp alle ${pause} s springt die Holzlocke nicht`, () => {
  const w = new World(), b = boden(heightAt);
  let vor = locke(w, b), stand = 0, weg = 0;
  const prüft = (): void => {
    const l = locke(w, b);
    assert.ok(Math.hypot(l.x - vor.x, l.y - vor.y, l.z - vor.z) < 0.75, `${[vor.x, vor.y, vor.z]} → ${[l.x, l.y, l.z]}`);
    vor = l;
    const s = schneemann(w);
    if (s !== null) stand++;
    else if (stand) weg++, stand = 0;
  };
  for (let i = 0; i < 9; i++) tippt(w, KUGEL, 9), lauf(w, pause, prüft);
  lauf(w, SEKUNDEN + 1, prüft);
  assert.ok(weg >= 1 && schneemann(w) === null);
  assert.deepEqual([vor.x, vor.y, vor.z].map((v) => Math.round(v * 100)), [0, 0, 0]);
});
test('wer gerade auf dem Span ist, hat Vorfahrt', () => {
  const w = new World(), { nein } = griffe.get(KUGEL)!, p = w.people.list[0]!;
  assert.equal(nein!(w), null);
  Object.assign(p, { visible: true, x: SPAN.x + 4, y: heightAt(SPAN.x, SPAN.z) + 8, z: SPAN.z });
  assert.ok(nein!(w));
});
