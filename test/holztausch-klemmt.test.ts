// Rechenzeit: 30 s
/** Was auch dazwischenkommt, kein Trupp bleibt stecken, und jeder geht seinen Weg zu Fuß. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ersatz, lage, tippt } from '../src/sim/streichholz.ts';
import { tauscher, trupps } from '../src/sim/holztausch.ts';
import type { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';
import { spiel, wächter, zündet } from './streichholz-welt.ts';

const holz = hölzer().flatMap((h, i) => (h.mütze ? [] : [i]));
/** Jedes siebte Holz ist ein Stummel, `ab` verschiebt sie. Nach `nach` Sekunden geschieht alle paar Sekunden etwas. */
function lauf(viele: number, ab: number, nach: number, sek: number, alle: number, was: (w: World, n: number, zufall: () => number) => void, stunde = 14): World {
  const { w, port } = spiel(stunde), prüft = wächter(w);
  let zahl = 1 + ab * 7919 + nach * 31, n = 0;
  const zufall = (): number => (zahl = (zahl * 48271) % 2147483647) / 2147483647, t0 = w.time;
  for (let k = 0; k < viele; k++) zündet(w, holz[(k * 7 + ab) % holz.length]!);
  while (w.time - t0 < nach + sek && (n < 3 || tauscher(w).size || [...ersatz(w)].length)) {
    w.step(1 / 10), port.tick(), prüft();
    if (w.time - t0 > nach + n * alle) was(w, n++, zufall);
  }
  return w;
}
/** Vierzehn Hölzer auf einmal, irgendwo */
const schub = (w: World, n: number, zufall: () => number): void => { if (n < 6) for (let k = 0; k < 14; k++) { const i = holz[Math.floor(zufall() * holz.length)]!; for (let q = 0; q < 3; q++) if (lage(w, i).stufe < 3) tippt(w, i); } };

test('Holztausch: Brennt immer wieder anderswo etwas, bleibt kein Trupp stehen', () => {
  lauf(40, 1, 70, 330, 90, schub);
  lauf(30, 4, 60, 420, 90, schub);
});

test('Holztausch: Alle paar Sekunden muss jemand fort, und die anderen machen trotzdem weiter', () => {
  const w = lauf(14, 2, 40, 900, 5, (w, n, zufall) => {
    const da = [...tauscher(w).keys()], p = da[Math.floor(zufall() * da.length)], vorher = p?.script;
    // Ein neuer Tagesabschnitt holt ihn, mitten in dem, was er gerade tut.
    if (p && n < 80) p.script = (function* () { if (vorher) yield* vorher; })();
  });
  assert.ok(!trupps(w).length && ![...ersatz(w)].length);
});

test('Holztausch: Auch wenn jemand dabei die Uhr verstellt', () => {
  const w = lauf(12, 3, 60, 900, 100, (w, n, zufall) => { if (n < 5) w.hour = Math.floor(zufall() * 24); });
  assert.ok(!trupps(w).length && ![...ersatz(w)].length);
});
