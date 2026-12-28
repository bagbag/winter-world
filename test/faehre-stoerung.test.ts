import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { anBord, still, wer } from './faehre-welt.ts';
import { until, world } from './leben-harzmeer-welt.ts';

const { FAEHRE, fahrt, filmDauer, filmfahrt, böe, imBoot, imRumpf, kippt } = await import('../src/regions/harzmeer/fahrplan.ts');

test('Stromausfall und Laden mitten auf dem Meer: Steuerfrau und Fahrgast bleiben im Boot', () => {
  const ab = fahrt(1, 'insel').ab, w = still(ab - 0.7), an = (v: typeof w): void => { for (const n of ['Swantje', 'Flut']) assert.ok(anBord(v, n), `${n}: ${wer(v, n).note}`); };
  until(w, w.day, ab + 0.2);
  an(w);
  w.power.blackout();
  until(w, w.day, ab + 0.5, () => an(w));
  const saved = read(JSON.parse(JSON.stringify(snapshot(w))))!, again = world();
  restore(again, saved);
  again.weather.auto = false;
  until(again, again.day, again.hour + 0.2);
  an(again);
});

test('Filmstrecke: Das Boot fährt vor die Brücke und zurück vors Nest, Swantje bleibt am Ruder, andere Welten merken nichts', () => {
  const w = still(15.3), ruhig = world(), am = (): boolean => { const p = wer(w, 'Swantje'), f = FAEHRE.wo(w); return p.visible && Math.hypot(p.x - f.x, p.z - f.z) < 2.5; };
  until(w, w.day, 15.35);
  for (const [was, x, z] of [['hin', 75, 140], ['zurück', 58, 92]] as const) {
    filmfahrt(w, was);
    assert.ok(filmDauer(was) > 18 && filmDauer(was) < 26, `${filmDauer(was)}`);
    for (let i = 0; i < (filmDauer(was) + 4) * 30; i++) { w.step(1 / 30); if (i > 40 && i % 15 === 0) assert.ok(am(), `${was} ${i}: ${wer(w, 'Swantje').note}`); }
    const f = FAEHRE.wo(w), s = wer(w, 'Swantje');
    assert.ok(s.y > -5.6, `Swantje steht auf der Kiste: ${s.y}`);
    assert.ok(w.people.list.filter((p) => p !== s && p.visible && Math.hypot(p.x - f.x, p.z - f.z) < 3).length <= 1, 'höchstens ein Gast fährt mit');
    assert.ok(Math.hypot(f.x - x, f.z - z) < 0.1 && Math.abs(f.tempo) < 0.05, `${f.x}/${f.z}`);
  }
  assert.ok(Math.abs(Math.cos(FAEHRE.wo(w).ry) + 1) < 0.05, 'Bug zum Nest');
  assert.deepEqual(FAEHRE.wo(ruhig), FAEHRE.stand(ruhig.hour));
  filmfahrt(w, null);
  assert.deepEqual(FAEHRE.wo(w), FAEHRE.stand(w.hour));
});

test('Böe: Das Boot schaukelt, schwingt aus, und was am Rumpf hängt, kippt mit', () => {
  const w = { time: 100, hour: 15.3, weather: { wind: 0 } }, mast = { at: [0, 4, 0] as const, ry: 0 };
  assert.equal(kippt(w), 0);
  böe(w);
  let vorn = 0, spät = 0;
  for (let i = 1; i < 400; i++) {
    w.time = 100 + i / 30;
    const k = Math.abs(kippt(w)), a = imBoot(w, mast), b = imRumpf(w, mast);
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - 8 * Math.sin(k / 2)) < 1e-6);
    assert.ok(Math.abs(Math.abs(kippt(w, true)) - k / 3) < 1e-9);
    if (i < 150) vorn = Math.max(vorn, k);
    if (i > 270) spät = Math.max(spät, k);
  }
  assert.ok(vorn > 0.17 && vorn <= 0.2 && spät < 0.006, `${vorn} ${spät}`);
  assert.equal(kippt(w), 0);
});
