// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FUSS } from '../src/sim/holzplatz.ts';
import { WEG, punkt } from '../src/sim/holzwippe.ts';
import { gebunden, hilftHeben, tauscher, trupps, zeug, type Trupp } from '../src/sim/holztausch.ts';
import { einsatz } from '../src/sim/loeschke.ts';
import { brände, ersatz, lage, tippt } from '../src/sim/streichholz.ts';
import { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';
import { zündet } from './streichholz-welt.ts';

/** Hier ist ringsum Platz. */
const FREI = 308;
/** Eine Welt, in der dieses Holz eben bis auf einen Stummel abgebrannt ist. */
function welt(i: number): World {
  const w = new World();
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = 11;
  for (let k = 0; k < 40; k++) w.step(1 / 20);
  zündet(w, i);
  return w;
}
const bis = (w: World, sek: number, wahr: () => boolean): boolean => {
  for (let k = 0; k < sek * 20 && !wahr(); k++) w.step(1 / 20);
  return wahr();
};
const einer = (w: World): Trupp | undefined => trupps(w)[0];

test('Wippe: Zu zweit sind sie zu leicht und hängen in der Luft. Dann steht das Holz, ohne Kran und ohne einen Sprung', () => {
  const w = welt(FREI), h = hölzer()[FREI]!;
  assert.ok(bis(w, 260, () => einer(w)?.phase === 'hängt'), einer(w)?.phase);
  const t = einer(w)!, holz = t.stücke.find((s) => s.art === 'neu')!, hoch = (): readonly [number, number, number] => { const l = 7 * h.hoch; return [holz.x + Math.sin(holz.ry) * Math.cos(holz.steil) * l, holz.y + Math.sin(holz.steil) * l, holz.z + Math.cos(holz.ry) * Math.cos(holz.steil) * l]; };
  assert.equal(t.leute.filter((p) => p.lift > 0.2).length, 2);
  let vor = hoch(), weit = 0;
  assert.ok(bis(w, 40, () => {
    const q = hoch();
    weit = Math.max(weit, Math.hypot(q[0] - vor[0], q[1] - vor[1], q[2] - vor[2]));
    vor = q;
    // Der Fuß bleibt immer über dem Loch.
    assert.ok(Math.hypot(holz.x - h.x, holz.z - h.z) < 0.01 && holz.an === FUSS);
    assert.equal(t.klapp, 0);
    return t.phase === 'stampft';
  }));
  assert.ok(weit < 0.6, `${weit}`);
  assert.ok(Math.abs(holz.steil - Math.PI / 2) < 0.01 && Math.abs(holz.y - h.y - FUSS * h.hoch) < 0.01);
  assert.ok(bis(w, 120, () => ![...ersatz(w)].length && !tauscher(w).size), einer(w)?.phase);
  assert.ok(w.people.list.every((p) => p.hold !== 'schaufel' || p.note.indexOf('Schneehaufen') < 0));
});

test('Wippe: Brennt es nebenan, während sie zappeln, lassen sie los und fangen danach neu an', () => {
  const w = welt(FREI);
  assert.ok(bis(w, 260, () => einer(w)?.phase === 'hängt'));
  const t = einer(w)!, zwei = t.leute.filter((p) => p.lift > 0.2), nah = hölzer().map((h, i) => ({ i, d: Math.hypot(h.x - hölzer()[FREI]!.x, h.z - hölzer()[FREI]!.z), m: h.mütze })).filter((q) => !q.m && q.d > 1).sort((a, b) => a.d - b.d)[0]!.i;
  for (let k = 0; k < 3; k++) tippt(w, nah);
  assert.ok(bis(w, 3, () => [...brände(w)].some(([, l]) => l.stufe === 3)));
  assert.ok(bis(w, 2, () => zwei.every((p) => p.lift === 0)), zwei.map((p) => p.lift).join());
  assert.equal(t.phase, 'springt');
  assert.ok(bis(w, 600, () => lage(w, FREI).rest === 1 && !tauscher(w).size && !einsatz(w).size), einer(w)?.phase);
});

test('Wippe: Brennt es ein Stück weiter weg, zappeln sie weiter', () => {
  const w = welt(FREI), h = hölzer()[FREI]!, weiter = hölzer().map((q, i) => ({ i, d: Math.hypot(q.x - h.x, q.z - h.z), m: q.mütze })).filter((q) => !q.m && q.d > 12).sort((a, b) => a.d - b.d)[0]!.i;
  assert.ok(bis(w, 260, () => einer(w)?.phase === 'hängt'));
  for (let k = 0; k < 3; k++) tippt(w, weiter);
  assert.ok(bis(w, 15, () => { assert.notEqual(einer(w)!.phase, 'springt'); return einer(w)!.phase === 'gerade'; }), einer(w)?.phase);
  assert.equal(lage(w, weiter).stufe, 3);
});

test('Wippe: Brennt es nebenan beim Tragen oder beim Kippen, bringen sie das Holz erst zur Ruhe. Dann wird gelöscht', () => {
  for (const [phase, ruht] of [['hebtNeu', 'springt'], ['wippt', 'räumt']] as const) {
    const w = welt(FREI), h = hölzer()[FREI]!;
    assert.ok(bis(w, 260, () => einer(w)?.phase === phase && einer(w)!.t > 0.8), einer(w)?.phase);
    const t = einer(w)!, holz = t.stücke.find((s) => s.art === 'neu')!, alle = [...t.leute], nah = hölzer().map((q, i) => ({ i, d: Math.hypot(q.x - h.x, q.z - h.z), m: q.mütze })).filter((q) => !q.m && q.d > 1).sort((a, b) => a.d - b.d)[0]!.i;
    for (let k = 0; k < 3; k++) tippt(w, nah);
    assert.ok(bis(w, 1, () => lage(w, nah).stufe === 3));
    // Bis es liegt oder steht, ist jeder gebunden, und es geht in jedem Schritt weiter.
    assert.ok(bis(w, 20, () => {
      if (t.phase === ruht) return true;
      for (const p of alle) assert.ok(gebunden(w, p) && !einsatz(w).has(p), `${t.phase} ${p.name}`);
      const { t: zeit, phase: jetzt } = t;
      w.step(1 / 20);
      assert.ok(t.phase !== jetzt || t.t > zeit, `${jetzt} steht still`);
      return t.phase === ruht;
    }), t.phase);
    if (phase === 'hebtNeu') assert.ok(holz.steil < 0 && Math.hypot(holz.x - h.x, holz.z - h.z) < 0.01);
    else assert.equal(lage(w, FREI).rest, 1);
    for (const p of alle) assert.ok(!gebunden(w, p), p.name);
    assert.ok(bis(w, 200, () => !lage(w, nah).stufe && !einsatz(w).size), `Stufe ${lage(w, nah).stufe}`);
    assert.ok(bis(w, 400, () => lage(w, FREI).rest === 1 && !tauscher(w).size), einer(w)?.phase);
  }
});

test('Wippe: Ein Tipp holt den Vogel früher her', () => {
  const dauert = (hilft: boolean): number => {
    const w = welt(FREI);
    assert.ok(bis(w, 260, () => einer(w)?.phase === 'hängt'));
    const von = w.time, t = einer(w)!, [x, z] = punkt(t.wippe!, WEG, 0);
    assert.ok(zeug(t).haufen[0] === 1);
    if (hilft) assert.match(hilftHeben(w, { x, z })!, /leicht/);
    assert.ok(bis(w, 20, () => t.phase === 'wippt'));
    return w.time - von;
  };
  assert.ok(dauert(true) < dauert(false) - 1);
});
