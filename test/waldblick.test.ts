// Rechenzeit: 6 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Person } from '../src/sim/people.ts';
import type { Szene } from '../src/sim/loeschke.ts';
import { lage, wartetAlle, zündeAlle } from '../src/sim/streichholz.ts';
import type { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';
import { anderer, beginnt, einsätze, nächster, weiter, überWald, type Einsatz } from '../src/view/mittendrin/waldblick.ts';
import { spiel, zünde } from './streichholz-welt.ts';

const trupp = (holz: number, tat: Szene['tat'], ab = 5): Einsatz => ({ holz, leute: [{ wer: { x: hölzer()[holz]!.x + ab, z: hölzer()[holz]!.z } as Person, tat, mittel: null, mit: [], holz, spannend: 0, seit: 0 }] });
const nichts = { mittel: [], leute: [] };
/** Das Holz, bei dem die Kamera ist */
const wo = (w: World, t = 1): number | null => { const m = überWald(w, t, false).motiv?.wer; return m ? (m as { holz: number }).holz : null; };

test('Ein Klick führt zu einem anderen Holz, lieber zu einem, an dem es erst beginnt', () => {
  const alt = trupp(0, 'mittel'), neu = trupp(1, 'rennt'), mitten = trupp(2, 'mittel'), fern = trupp(3, 'rennt', 60), alle = [alt, neu, mitten, fern];
  const würfe = (l: Einsatz[], hier: number | null) => new Set(Array.from({ length: 20 }, (_, i) => anderer(l, hier, nichts, () => i / 20)));
  assert.deepEqual(alle.map(beginnt), [false, true, false, false]);
  assert.ok(!beginnt(trupp(4, 'löscht')), 'wer allein wirft, ist mittendrin');
  assert.deepEqual(würfe(alle, 0), new Set([neu]));
  assert.deepEqual(würfe(alle, 1), new Set([alt, mitten, fern]));
  assert.equal(anderer([alt], 0, nichts), null, 'nie zweimal dasselbe');
});

test('Wo sie weitergeht, gibt es möglichst ein anderes Mittel und andere Leute zu sehen', () => {
  const mit = (holz: number, mittel: Szene['mittel']): Einsatz => { const [chef, helfer] = [trupp(holz, 'rennt'), trupp(holz, 'rennt')]; return { holz, leute: [...chef.leute, { ...helfer.leute[0]!, mittel }] }; };
  const schlauch = mit(1, 'schlauch'), eimer = mit(2, 'eimer'), eistee = mit(3, 'eistee'), allein = trupp(4, 'rennt'), g = { mittel: ['schlauch', 'eimer'], leute: [eistee.leute[0]!.wer] };
  assert.equal(anderer([schlauch, eimer, eistee], 0, g), eistee, 'ein Klick wartet nicht auf andere Leute');
  assert.equal(nächster([schlauch, eimer, eistee], 0, g, 0), eimer);
  assert.equal(nächster([schlauch, eistee, allein], 0, g, 0), undefined, 'erst wartet sie');
  assert.equal(nächster([schlauch, eistee], 0, g, 7), schlauch, 'dann lieber andere Leute');
  assert.equal(nächster([eistee], 0, g, 11), eistee, 'zuletzt, wer da ist');
});

test('Von selbst bleibt sie bei einem Holz, von der Ankunft bis die Flamme aus ist, ob eines brennt oder alle', () => {
  for (const viele of [false, true]) {
    const s = spiel(11), { w, run, nah } = s;
    if (viele) zündeAlle(w), wartetAlle(w, 3);
    else zünde(s, nah[3]!);
    let bei: number | null = null, besucht = 0, t = 0;
    überWald(w, 0, false);
    run(viele ? 240 : 150, () => {
      const jetzt = wo(w, (t += 1 / 15));
      if (jetzt === bei) return false;
      if (bei !== null) assert.ok(lage(w, bei).aus > 3, `geht von ${bei} fort, bevor die Flamme aus ist`);
      if (jetzt !== null) besucht++, assert.ok(beginnt(einsätze(w).find((e) => e.holz === jetzt)!), 'kommt mitten im Kampf');
      bei = jetzt;
      return false;
    });
    assert.ok(viele ? besucht >= 3 : besucht === 1, `${besucht} Einsätze gesehen`);
    if (!viele) continue;
    for (let i = 0; i < 10; i++) { const vor = wo(w); weiter(w); assert.notEqual(wo(w), vor); }
  }
});
