// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { einsatz, funkenzug } from '../src/sim/loeschke.ts';
import { ersatz, lage, naht, tippt, zündeAlle } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { bisFertig, spiel } from './streichholz-welt.ts';

const brennbar = hölzer().map((h, i) => [h, i] as const).filter(([h]) => !h.mütze).map(([, i]) => i);

test('Wandern die Funken schon, stört sie ein Tipp auf ihr Holz nicht, und alle kommen an', () => {
  const s = spiel(17), { w, run } = s;
  zündeAlle(w), run(30);
  run(800, () => funkenzug(w).lichter(w).length > 4);
  assert.ok(funkenzug(w).lichter(w).length > 4);
  // Einer ist schon fort. Auf seinem Holz ist nichts mehr anzuzünden, bis es versorgt ist, und er wandert weiter.
  const { i } = funkenzug(w).lichter(w).at(-1)!;
  for (let n = 0; n < 3; n++) s.tipp(i), run(0.2);
  assert.equal(lage(w, i).stufe, 0);
  assert.ok(funkenzug(w).lichter(w).some((q) => q.i === i));
  bisFertig(s);
  run(60, () => !funkenzug(w).lichter(w).length);
  assert.equal(funkenzug(w).lichter(w).length, 0);
});

test('Zwölf verstreute Feuer auf beiden Seiten vom Gleis: Jedes wird versorgt, und alle gehen heim', () => {
  for (const stunde of [7, 17]) {
    const s = spiel(stunde), { w, run } = s, an = brennbar.filter((_, n) => n % 29 === 0).slice(0, 12);
    for (const i of an) for (let k = 0; k < 3; k++) s.tipp(i);
    run(320, () => !einsatz(w).size && an.every((i) => !lage(w, i).stufe && !lage(w, i).funke));
    assert.equal(einsatz(w).size, 0);
    assert.ok(an.every((i) => !lage(w, i).stufe && !lage(w, i).funke), `${stunde} Uhr`);
  }
});

test('Die Mütze eines angebrannten Holzes geht auch herunter, außer es arbeitet jemand daran; ersetzt wird es trotzdem', () => {
  const s = spiel(17), { w, run } = s;
  zündeAlle(w);
  const kurz = (): number => [...ersatz(w)].find(({ i, stummel }) => !stummel && (lage(w, i).mütze ?? 0) > 5)?.i ?? -1;
  run(400, () => kurz() >= 0 && !einsatz(w).size);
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

test('Ruft etwas anderes Löschke mitten im Löschen ab, fängt er neu an, und der alte Trupp geht heim', () => {
  const s = spiel(22), { w, run, l } = s, hilft = (): boolean => [...einsatz(w)].some(([e, f]) => e !== l && f.phase === 'hilft') && einsatz(w).get(l)?.phase !== 'heim';
  for (const i of s.nah.slice(0, 2)) for (let k = 0; k < 3; k++) s.tipp(i);
  run(60, hilft);
  assert.ok(hilft());
  // Nachts wacht er erst auf und hat so lange noch kein Ziel.
  w.people.clear((p) => p === l);
  bisFertig(s);
  assert.ok(s.nah.slice(0, 2).every((i) => !lage(w, i).stufe));
});
