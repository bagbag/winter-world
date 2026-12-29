import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HAUFEN, altesHolz, altholz, spitzt, späneberg, wirftAb } from '../src/sim/altholz.ts';
import type { Stück } from '../src/sim/holztausch.ts';
import { World } from '../src/sim/world.ts';
import { SEKUNDEN, zusätzlich } from '../src/regions/streichholzwald/saegewerk/gatter.ts';
import { LEER, saegewerk } from '../src/regions/streichholzwald/saegewerk/saegewerk.ts';

const stück = (i: number, art: 'alt' | 'wurzel', ganz = false): Stück => ({ art, i, rest: 0.3, an: 0.4, x: -254, y: 1.5, z: 23.6, ry: 1, steil: 0.08, fach: i, ...(ganz && { ganz: true as const }) });
const welt = (stunde: number): World => {
  const w = new World();
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = stunde;
  return w;
};
const lauf = (w: World, sek: number, je = (): void => {}): void => { for (let k = 0; k < sek * 20; k++) w.step(1 / 20), je(); };

test('Altholz: Nachts bleiben die Stummel liegen, am Morgen macht der Spitzer Späne daraus', () => {
  const w = welt(23);
  lauf(w, 1);
  // Der erste ist noch ein Stück mit seiner Wurzel: ein Hüpfer für beide
  wirftAb(w, [stück(0, 'alt', true), stück(0, 'wurzel', true), stück(1, 'alt'), stück(1, 'wurzel')], false);
  lauf(w, 20);
  assert.equal(altholz(w).haufen.length, 3);
  assert.equal(altesHolz(w).length, 4);
  assert.equal(späneberg(w), 0);
  let dreht = false;
  lauf(w, 280, () => { dreht ||= spitzt(w); });
  assert.ok(dreht, 'der Spitzer steht');
  assert.equal(altesHolz(w).length, 0, `um ${w.hour.toFixed(1)} Uhr liegt noch etwas da`);
  assert.ok(späneberg(w) > 0.3);
});

test('Altholz: Auch von drei vollen Fuhren wird der Haufen nicht größer, kein Gespann steht lange, und der Rest hüpft gleich in den Spitzer', () => {
  const w = welt(23);
  lauf(w, 1);
  for (let n = 0; n < 3; n++) assert.ok(wirftAb(w, Array.from({ length: 12 }, (_, i) => [stück(i, 'alt'), stück(i, 'wurzel')]).flat(), true) < 7);
  assert.equal(altesHolz(w).length, 72);
  let zuletzt = 72;
  // Bis hierhin steht jeder Schlitten noch im Hof. Es werden weniger, eines nach dem anderen.
  lauf(w, 45, () => { const n = altesHolz(w).length; assert.ok(zuletzt - n <= 1, `${zuletzt - n} auf einmal`); zuletzt = n; });
  assert.equal(altholz(w).haufen.length, HAUFEN);
  assert.equal(altesHolz(w).length, HAUFEN);
  assert.equal(späneberg(w), 1);
});

test('Gatter: Zum Feierabend und nach jedem Antippen ist die Säge leer', () => {
  const { pose } = saegewerk(() => 0), tipps = [0, 0.3, 0.8, 1.5].map((zeit, i) => ({ zeit, nr: i + 1, wo: { x: 0, y: 0, z: 0 } }));
  for (const ruhig of [false, true]) {
    const mehr = zusätzlich({ seit: 0, schwung: 0, mal: 4, tipps }, 1.5 + SEKUNDEN, ruhig), p = pose({ run: LEER + mehr, hell: false, flug: 0 });
    assert.ok(Math.abs(mehr - Math.round(mehr)) < 1e-9 && mehr >= 1);
    assert.ok(p.stamm!.x! < -0.3, 'der Stamm steckt noch');
    assert.equal(p.leisten!.show, false);
  }
});
