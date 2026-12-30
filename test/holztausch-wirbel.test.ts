// Rechenzeit: 35 s
/** Alles durcheinander: neue Feuer, Leute, die fort müssen, eine verstellte Uhr, Sturm und lauter Tipps. Der Wächter sieht nach, ob ein Trupp stehen bleibt. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kranOrt, tauscher, trupps } from '../src/sim/holztausch.ts';
import { brände, ersatz, lage, tippt } from '../src/sim/streichholz.ts';
import type { Person } from '../src/sim/people.ts';
import { hölzer } from '../src/world/wald.ts';
import { spiel, wächter, zündet } from './streichholz-welt.ts';

const holz = hölzer().flatMap((h, i) => (h.mütze ? [] : [i]));
/** Ein neuer Tagesabschnitt holt ihn, mitten in dem, was er gerade tut. */
const fort = (p: Person): void => { const vorher = p.script; p.script = (function* () { if (vorher) yield* vorher; })(); };
/** Wie es weitergeht, hängt nur an `nr`. Jede dieser Nummern hat schon einmal einen Trupp zum Stehen gebracht. */
function wirbel(nr: number): void {
  let z = nr * 7919 + 13;
  const rnd = (): number => (z = (z * 48271) % 2147483647) / 2147483647, wahl = <T,>(l: readonly T[]): T | undefined => l[Math.floor(rnd() * l.length)];
  const { w, port, tipp } = spiel(wahl([2, 7, 11, 14, 17, 20, 23])!), viele = wahl([4, 9, 14, 20, 30, 40])!, prüft = wächter(w), jede = wahl([12, 25, 45, 80])!, t0 = w.time;
  if (nr % 4 === 0) w.weather.set('sturm', 1e9);
  for (let k = 0; k < viele; k++) zündet(w, holz[(k * 7 + nr * 11) % holz.length]!);
  let next = 30, tippe = 5, n = 0;
  const stummel = (): number[] => [...ersatz(w)].map((e) => e.i), brennt = (): boolean => [...brände(w)].some(([, l]) => l.stufe === 3 || l.funke);
  for (let t = 0; n < 15 || t < 60 || stummel().length || brennt() || tauscher(w).size; ) {
    w.step(1 / 10), port.tick(), prüft(), (t = w.time - t0);
    assert.ok(t < 2500, `Nr. ${nr} wird nicht fertig: ${stummel().join()}`);
    const da = trupps(w);
    if (t > tippe && n < 15) {
      tippe = t + 1 + rnd() * 6;
      const l = stummel(), q = wahl(da);
      if (q && rnd() < 0.5) port.ask({ kind: 'baum', at: hölzer()[q.hölzer[0] ?? -1] ?? kranOrt(q) });
      else if (l.length) tipp(wahl(l)!);
    }
    if (t < next || n >= 15) continue;
    next = t + jede * (0.5 + rnd()), n++;
    const art = wahl(['feuer', 'feuer', 'fort', 'leer', 'uhr']), q = wahl(da);
    if (art === 'feuer') {
      const o = (q && rnd() < 0.7 ? hölzer()[wahl(q.hölzer) ?? -1] ?? q.leute[0] : null) ?? hölzer()[wahl(holz)!]!, weit = (i: number): number => Math.hypot(hölzer()[i]!.x - o.x, hölzer()[i]!.z - o.z), nah = holz.filter((i) => lage(w, i).rest === 1 && !lage(w, i).stufe).sort((a, b) => weit(a) - weit(b)), ab = Math.floor(rnd() * 5);
      for (const i of nah.slice(ab, ab + 1 + Math.floor(rnd() * 12))) for (let k = 0; k < 3; k++) if (lage(w, i).stufe < 3) tippt(w, i);
    } else if (art === 'fort') for (let k = 1 + Math.floor(rnd() * 3); k > 0; k--) { const p = wahl([...tauscher(w).keys()]); if (p) fort(p); }
    else if (art === 'leer' && q) q.leute.slice(Math.floor(rnd() * 3)).forEach(fort);
    else if (art === 'uhr') w.hour = Math.floor(rnd() * 24);
  }
  assert.equal(trupps(w).length, 0);
}

test('Holztausch: Kommt alles zugleich, bleibt kein Trupp stehen, und am Ende fehlt keines', () => { for (const nr of [4, 16, 19, 22, 23, 47, 97]) wirbel(nr); });

test('Holztausch: Muss einer der zwei fort, die vorausgehen, stellt sich auch sein Ersatz richtig hin', () => {
  const { w, port } = spiel(14), prüft = wächter(w), t0 = w.time;
  for (let k = 0; k < 14; k++) zündet(w, holz[(k * 7 + 500) % holz.length]!);
  let weg = false;
  while (w.time - t0 < 900 && (!weg || [...ersatz(w)].length)) {
    w.step(1 / 10), port.tick(), prüft();
    // Der Ersatz kommt von der anderen Seite und sucht sich eine neue Stelle. Der andere stand schon auf der alten.
    if (weg || w.time - t0 < 64.6) continue;
    const t = trupps(w).find((q) => q.vor?.phase === 'geht' && q.leute.length === 4 && q.paar[1]);
    if (t) fort(t.paar[1]!), (weg = true);
  }
  assert.ok(weg && ![...ersatz(w)].length);
});
