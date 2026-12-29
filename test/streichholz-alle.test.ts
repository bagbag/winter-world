// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sein } from '../src/sim/loeschen/kerzenloescher.ts';
import { einsatz, funkenzug, großerBrand, schläuche } from '../src/sim/loeschke.ts';
import { alle, brände, ersatz, lage, naht, tippt, wartetAlle, zündeAlle } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { bisFertig, spiel, zünde } from './streichholz-welt.ts';

test('Alle auf einmal: Es kommen höchstens zwanzig, retten einen guten Teil, und am Ende ist jedes versorgt', () => {
  for (const stunde of [17, 23]) {
    const s = spiel(stunde), { w, run, l } = s, brennbar = hölzer().map((h, i) => [h, i] as const).filter(([h]) => !h.mütze).map(([, i]) => i);
    const wo = new Map<unknown, readonly [number, number]>(), kam = new Map<unknown, readonly [number, number]>(), merkt = (): boolean => {
      for (const p of w.people.list) if (einsatz(w).has(p)) { if (!kam.has(p)) kam.set(p, wo.get(p)!); } else { const v = kam.get(p); if (v) assert.ok(Math.hypot(p.x - v[0], p.z - v[1]) < 1.5, `${p.name} steht nicht, wo er war`), kam.delete(p); wo.set(p, [p.x, p.z]); }
      return false;
    };
    merkt();
    assert.ok(zündeAlle(w));
    wartetAlle(w, 3);
    run(2.8, merkt);
    assert.equal([...brände(w)].filter(([, q]) => q.stufe).length, 0, 'es wartet auf die Kamera');
    run(15, merkt);
    assert.ok(brennbar.filter((i) => lage(w, i).stufe === 3).length > brennbar.length * 0.9);
    assert.ok(!zündeAlle(w));
    // Auf die letzte Flamme wartet der Kerzenlöscher, siehe kerzenloescher.test.ts.
    let jubel = false, leute = 0, letzte = 0, imBett = 0, unterwegs = 0;
    run(320, () => {
      const zug = funkenzug(w), brennt = brennbar.some((i) => i !== sein() && lage(w, i).stufe === 3);
      if (brennt) letzte = w.time;
      unterwegs = Math.max(unterwegs, zug.lichter(w).length);
      if (zug.unterwegs()) imBett = w.time, assert.ok(!jubel, 'gejubelt wird erst, wenn alle schlafen');
      jubel ||= !!großerBrand(w)?.letztes?.jubelt;
      merkt();
      leute = Math.max(leute, [...einsatz(w).values()].filter((f) => f.phase === 'kolonne' || f.phase === 'kommt').length);
      return alle(w) === null && !einsatz(w).size;
    });
    assert.ok(jubel);
    assert.equal(alle(w), null);
    assert.equal(einsatz(w).size, 0);
    assert.equal(schläuche(w).length, 0);
    assert.ok(brennbar.every((i) => { const q = lage(w, i); return !q.stufe && !q.funke; }));
    const kaputt = [...ersatz(w)].length;
    assert.ok(kaputt > 0 && kaputt < brennbar.length * 0.35, `${kaputt} zu ersetzen`);
    assert.ok(brennbar.every((i) => { const q = lage(w, i); return q.rest < 0.28 || q.mütze !== null; }), 'jedes hat seine Mütze oder ist ein Stummel');
    assert.ok(unterwegs > 30 && imBett - letzte > 20 && imBett - letzte < 75, `${unterwegs} Lichter, im Bett nach ${imBett - letzte} s`);
    assert.ok(funkenzug(w).schlafen()!.every((n) => n > 0), 'in jeder Laterne schläft jemand');
    assert.ok(leute > 12 && leute <= 20, `${leute} Leute zugleich`);
    assert.ok(l.visible || l.inside);
  }
});

test('Alle auf einmal, wenn schon Stummel stehen: Sie bleiben Stummel', () => {
  const s = spiel(17), { w, run } = s;
  for (const k of [0, 30, 60, 90, 120, 150]) zünde(s, s.nah[k]!);
  run(300, () => !einsatz(w).size);
  const vorher = [...ersatz(w)].map(({ i }) => [i, lage(w, i).rest] as const), i = vorher.find(([, r]) => r < 0.3)![0];
  assert.ok(zündeAlle(w));
  run(16);
  assert.equal(lage(w, i).stufe, 0);
  assert.ok(bisFertig(s) > 12);
  assert.ok(vorher.every(([k, r]) => lage(w, k).rest <= r), 'auch angebranntes wird nicht wieder ganz');
});

test('Alle auf einmal, während Löschke schon löscht: Er erschrickt und läutet trotzdem', () => {
  const s = spiel(17), { w, run, nah, l } = s;
  zünde(s, nah[60]!);
  run(3);
  assert.ok(einsatz(w).get(l));
  zündeAlle(w);
  run(25, () => einsatz(w).get(l)?.phase === 'läutet');
  assert.equal(einsatz(w).get(l)?.phase, 'läutet');
});

test('Wer im Laternenumzug geht, löscht nicht mit', () => {
  const s = spiel(17), { w, run } = s;
  assert.ok(w.events.trigger('laternen'));
  run(6), zündeAlle(w);
  let zug = new Set<unknown>(), da = 0;
  run(60, () => {
    for (const p of einsatz(w).keys()) assert.ok(!zug.has(p), p.name);
    zug = new Set(w.people.list.filter((p) => p.day?.call?.bleibt?.()));
    da = Math.max(da, zug.size);
    return false;
  });
  assert.ok(da > 3);
});

test('Wandern die Funken schon, stört sie ein Tipp auf ihr Holz nicht, und alle kommen an', () => {
  const s = spiel(17), { w, run } = s;
  zündeAlle(w), run(30);
  run(300, () => funkenzug(w).lichter(w).length > 25);
  // Einer ist schon fort. Auf seinem Holz ist nichts mehr anzuzünden, bis es versorgt ist, und er wandert weiter.
  const wer = funkenzug(w).lichter(w).find(({ wer: { i } }) => lage(w, i).rest > 0.9 && lage(w, i).mütze === null), davor = funkenzug(w).lichter(w).length;
  assert.ok(wer);
  for (let n = 0; n < 3; n++) s.tipp(wer.wer.i), run(0.2);
  assert.equal(lage(w, wer.wer.i).stufe, 0);
  assert.ok(funkenzug(w).lichter(w).length > davor - 10);
  bisFertig(s);
  assert.equal(funkenzug(w).unterwegs(), 0);
});

test('Zwölf verstreute Feuer auf beiden Seiten vom Gleis: Es bleibt nie jemand beim Jubeln stehen', () => {
  for (const stunde of [7, 17]) {
    const s = spiel(stunde), { w, run } = s, an = hölzer().map((h, i) => [h, i] as const).filter(([h]) => !h.mütze).filter((_, n) => n % 29 === 0).slice(0, 12).map(([, i]) => i);
    for (const i of an) for (let k = 0; k < 3; k++) s.tipp(i);
    let letzte = 0;
    run(300, () => { if (an.some((i) => lage(w, i).stufe === 3)) letzte = w.time; return w.time - letzte > 5 && !großerBrand(w); });
    assert.ok(!großerBrand(w) && w.time - letzte < 75, `${stunde} Uhr: ${w.time - letzte} s nach der letzten Flamme`);
    run(60, () => !einsatz(w).size);
    assert.equal(einsatz(w).size, 0);
  }
});

test('Die Mütze eines angebrannten Holzes geht auch herunter, außer es arbeitet jemand daran; ersetzt wird es trotzdem', () => {
  const s = spiel(17), { w, run } = s;
  zündeAlle(w);
  const kurz = (): number => [...ersatz(w)].find(({ i, stummel }) => !stummel && (lage(w, i).mütze ?? 0) > 5)?.i ?? -1;
  run(320, () => kurz() >= 0 && !großerBrand(w));
  const i = kurz(), { rest } = lage(w, i);
  assert.ok(i >= 0 && rest < 1);
  tippt(w, i), naht(w, i);
  assert.equal(tippt(w, i), 'mütze', 'gerade kommt ein Trupp');
  run(1);
  assert.equal(tippt(w, i), 'fort');
  assert.ok(Math.abs(lage(w, i).rest - rest) < 1e-6 && [...ersatz(w)].some((e) => e.i === i));
  run(1);
  assert.equal(tippt(w, i), 'raucht');
  assert.ok(Math.abs(lage(w, i).rest - rest) < 1e-6);
  run(20);
  assert.ok([...ersatz(w)].some((e) => e.i === i), 'verpufft: Es wartet weiter auf seinen Ersatz');
});
