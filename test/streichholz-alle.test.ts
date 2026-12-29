// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { einsatz, funkenzug, geschafft, schläuche, szenen } from '../src/sim/loeschke.ts';
import { alle, brände, ersatz, lage, schneeplatz, wartetAlle, zündeAlle } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { bisFertig, dabei, spiel, zünde } from './streichholz-welt.ts';

const brennbar = hölzer().map((h, i) => [h, i] as const).filter(([h]) => !h.mütze).map(([, i]) => i);

test('Alle auf einmal, Tag und Nacht: Es kommen höchstens zwanzig, und am Ende ist jedes versorgt', () => {
  for (const stunde of [3, 11]) {
    const s = spiel(stunde), { w, run } = s, wo = new Map<unknown, readonly [number, number]>(), kam = new Map<unknown, readonly [number, number]>(), merkt = (): boolean => {
      for (const p of w.people.list) if (einsatz(w).has(p)) { if (!kam.has(p)) kam.set(p, wo.get(p)!); } else { const v = kam.get(p); if (v) assert.ok(Math.hypot(p.x - v[0], p.z - v[1]) < 1.5, `${p.name} steht nicht, wo er war`), kam.delete(p); wo.set(p, [p.x, p.z]); }
      return false;
    };
    merkt();
    assert.ok(zündeAlle(w));
    wartetAlle(w, 3);
    run(2.8, merkt);
    assert.equal([...brände(w)].filter(([, q]) => q.stufe).length, 0, 'es wartet auf die Kamera');
    run(15, merkt);
    assert.ok(Math.abs(w.hour - stunde) < 1, 'die Uhr läuft weiter wie immer');
    assert.ok(brennbar.filter((i) => lage(w, i).stufe === 3).length > brennbar.length * 0.9);
    assert.ok(!zündeAlle(w));
    let jubel = 0, leute = 0, gelöscht = 0;
    const weg = new Set<number>();
    run(900, () => {
      for (const [i, q] of brände(w)) if (q.aus < Infinity && !weg.has(i)) weg.add(i), q.wer === 'leute' && gelöscht++;
      if (geschafft(w)) jubel++, assert.ok(brennbar.every((i) => lage(w, i).stufe !== 3));
      merkt();
      leute = Math.max(leute, dabei(w));
      return alle(w) === null && !einsatz(w).size;
    });
    assert.ok(jubel > 5);
    assert.equal(alle(w), null);
    assert.equal(einsatz(w).size, 0);
    assert.equal(schläuche(w).length, 0);
    assert.ok(brennbar.every((i) => { const q = lage(w, i); return !q.stufe && !q.funke && (q.rest < 0.28 || q.mütze !== null || q.rest === 1); }), 'jedes hat seine Mütze, ist wieder blank oder ein Stummel');
    assert.ok(gelöscht > 15 && leute > 12 && leute <= 20, `${gelöscht} gelöscht, ${leute} Leute zugleich`);
    run(60, () => !funkenzug(w).lichter(w).length);
    assert.equal(funkenzug(w).lichter(w).length, 0);
    assert.ok(funkenzug(w).schlafen()!.every((n) => n > 0), 'in jeder Laterne schläft jemand');
  }
});

test('Je mehr von Hand angezündet sind, desto mehr Trupps, und keine zwei am selben Holz', () => {
  const trupps = (zahl: number): number => {
    const s = spiel(11), { w, run } = s;
    for (const i of s.nah.filter((_, n) => n % 3 === 0).slice(0, zahl)) zünde(s, i);
    let mehr = 0;
    run(50, () => {
      const l = szenen(w).filter((q) => q.tat === 'mittel' || q.tat === 'panne'), je = new Map(l.map((q) => [q.wer, q]));
      for (const q of l) for (const o of l) if (o.holz === q.holz) assert.ok(o === q || q.mit.includes(o.wer) || Math.hypot(o.wer.x - q.wer.x, o.wer.z - q.wer.z) >= 9, 'zwei Trupps an einem Holz');
      assert.equal(je.size, l.length, 'je Person eine Szene');
      mehr = Math.max(mehr, new Set(l.map((q) => q.holz)).size);
      return false;
    });
    return mehr;
  };
  assert.equal(trupps(1), 1);
  assert.ok(trupps(10) > 1);
});

test('Aus ist aus: Der Funke ist nach anderthalb Sekunden vom Kopf, und holt ihn niemand, geht er allein schlafen', () => {
  const s = spiel(11), { w, run, l, nah: [a] } = s;
  zünde(s, a!);
  // Ohne Löschke kommt niemand.
  const { visible } = l;
  run(300, () => { l.visible = false; return lage(w, a!).aus < Infinity; });
  run(1.5, () => { l.visible = false; return false; });
  assert.ok(lage(w, a!).schnee > 0);
  const p = schneeplatz(a!), h = hölzer()[a!]!;
  assert.ok(Math.hypot(p.x - h.x, p.z - h.z) > 1);
  l.visible = visible;
  // Löschke kommt jetzt und holt ihn, oder er ist schon unterwegs. Sitzen bleibt er nicht.
  run(60, () => !lage(w, a!).funke);
  assert.ok(!lage(w, a!).funke);
});

test('Alle auf einmal, wenn schon Stummel stehen: Sie bleiben Stummel', () => {
  const s = spiel(17), { w, run } = s;
  // Niemand kommt, bis die ersten abgebrannt sind.
  for (const k of [0, 30, 60, 90, 120, 150]) zünde(s, s.nah[k]!);
  const { visible } = s.l;
  run(700, () => { s.l.visible = false; return [...ersatz(w)].some(({ i }) => lage(w, i).rest < 0.3); });
  s.l.visible = visible;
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
  run(60, () => einsatz(w).get(l)?.phase === 'läutet');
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

test('Alle auf einmal: Tagsüber und abends kommt jedes Mittel dran, und keines nimmt den anderen den Platz weg', () => {
  const s = spiel(8), { w, run } = s, je = new Map<string, Set<number>>();
  zündeAlle(w);
  run(380, () => { for (const q of szenen(w)) if (q.mittel && q.mittel !== 'löscher' && (q.tat === 'mittel' || q.tat === 'panne')) je.set(q.mittel, (je.get(q.mittel) ?? new Set()).add(q.holz)); return w.hour > 22; });
  const zahl = Object.fromEntries([...je].map(([a, h]) => [a, h.size])), summe = Object.values(zahl).reduce((a, b) => a + b, 0);
  assert.deepEqual(Object.keys(zahl).sort(), ['eimer', 'eistee', 'pumpe', 'schlauch', 'schnee']);
  assert.ok(Object.values(zahl).every((n) => n > 1 && n <= summe * 0.55), JSON.stringify(zahl));
});
