// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { einsatz, funkenzug, szenen } from '../src/sim/loeschke.ts';
import { lage, schneeplatz, stülpt, zündeAlle } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { brenntGanz, spiel, zünde } from './streichholz-welt.ts';

test('Alle auf einmal am Tag: Es kommen höchstens zwanzig, und am Ende ist jedes versorgt', () => brenntGanz(11));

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

test('Brennt schon wieder eines, während ein Funke noch schlafen geht, kommt er trotzdem an', () => {
  const s = spiel(11), { w, run, nah: [a, b] } = s, zug = funkenzug(w);
  zünde(s, a!), run(1), stülpt(w, a!);
  run(20, () => (zug.schickt(w, a!), zug.lichter(w).length > 0));
  run(1);
  zünde(s, b!);
  assert.equal(lage(w, b!).stufe, 3);
  assert.equal(zug.lichter(w).length, 1);
  run(60, () => !zug.lichter(w).length);
  assert.equal(zug.schlafen()!.reduce((x, y) => x + y), 1);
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
