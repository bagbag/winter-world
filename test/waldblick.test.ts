// Rechenzeit: 6 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Person } from '../src/sim/people.ts';
import { alsNächstes, aufbau, szenen, type Szene } from '../src/sim/loeschke.ts';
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
  const sicht = new Map([[1, 0.3], [2, 0.9], [3, 1], [4, 0.5]]), sieht = (e: Einsatz) => sicht.get(e.holz)!, wo = (l: Einsatz[]) => new Set(Array.from({ length: 20 }, (_, i) => anderer(l, 0, nichts, () => i / 20, sieht)));
  assert.deepEqual(wo(alle), new Set([mitten, fern]), 'was man gut sieht, geht vor');
  assert.deepEqual(wo([neu, trupp(4, 'rennt')]).size, 1, 'sieht man nirgends gut hin, dann das beste');
});

test('Wo sie weitergeht, gibt es möglichst ein anderes Mittel und andere Leute zu sehen', () => {
  const mit = (holz: number, mittel: Szene['mittel']): Einsatz => { const [chef, helfer] = [trupp(holz, 'rennt'), trupp(holz, 'rennt')]; return { holz, leute: [...chef.leute, { ...helfer.leute[0]!, mittel }] }; };
  const schlauch = mit(1, 'schlauch'), eimer = mit(2, 'eimer'), eistee = mit(3, 'eistee'), allein = trupp(4, 'rennt'), g = { mittel: ['schlauch', 'eimer'], leute: [eistee.leute[0]!.wer] };
  assert.equal(anderer([schlauch, eimer, eistee], 0, g), eistee, 'ein Klick wartet nicht auf andere Leute');
  assert.equal(nächster([schlauch, eimer, eistee], 0, g, 0), eimer);
  assert.equal(nächster([schlauch, eistee, allein], 0, g, 0), undefined, 'erst wartet sie');
  assert.equal(nächster([schlauch, eistee], 0, g, 3), schlauch, 'dann lieber andere Leute');
  assert.equal(nächster([eistee], 0, g, 11), eistee, 'zuletzt, wer da ist');
  const schlecht = (e: Einsatz) => (e === eimer ? 0.4 : 1);
  assert.equal(nächster([schlauch, eimer], 0, g, 0, schlecht), undefined, 'im Dickicht nicht');
  assert.equal(nächster([schlauch, eimer], 0, g, 3, schlecht), schlauch);
  assert.equal(nächster([eimer], 0, g, 11, schlecht), eimer, 'es sei denn, sonst gibt es nichts');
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

test('Ins Bild kommt auch das Gerät mit den Leuten daran, von Anfang an, und beim Löschen rührt sich nichts', () => {
  for (const art of ['eistee', 'schnee', 'eimer', 'pumpe'] as const) {
    const s = spiel(11), { w, run, nah } = s, i = nah[0]!;
    alsNächstes(w, art);
    zünde(s, i);
    let t = 0, sah = 0, weit = 0, vor: readonly { readonly x: number; readonly z: number }[] | null = null;
    überWald(w, 0, false);
    run(2);
    weiter(w);
    run(90, () => {
      const { motiv: m } = überWald(w, (t += 1 / 15), false);
      if (!m || lage(w, i).stufe !== 3 || !szenen(w).some((q) => q.mittel === art && (q.tat === 'mittel' || q.tat === 'panne'))) return false;
      const x = m.rand.map((q) => q.x), z = m.rand.map((q) => q.z);
      // Der Rahmen steht schon, wenn sie anfangen.
      for (const [a, b] of aufbau(w, i)) assert.ok(a > Math.min(...x) - 0.1 && a < Math.max(...x) + 0.1 && b > Math.min(...z) - 0.1 && b < Math.max(...z) + 0.1, `${art} ist nicht ganz im Bild`);
      if (vor) weit = Math.max(weit, ...m.bald.map((q, n) => Math.hypot(q.x - vor![n]!.x, q.z - vor![n]!.z)));
      vor = m.bald;
      return ++sah > 60;
    });
    assert.ok(sah > 60, art);
    assert.ok(weit < 0.01, `${art} rückt um ${weit}`);
  }
});

test('Sieht man nicht, wie der Funke geholt wird, geht es nach dem schwarzen Kopf gleich weiter', () => {
  for (const gut of [true, false]) {
    const s = spiel(11), { w, run, nah } = s, i = nah[0]!;
    zünde(s, i);
    let t = 0, gelöscht = false, nah0 = false, fertig: number | null = null;
    überWald(w, 0, false);
    run(2);
    weiter(w);
    run(150, () => {
      const l = lage(w, i), m = überWald(w, (t += 1 / 15), false, () => (gut ? 1 : 0.2)).motiv, b = m?.wer as { fertig: number } | undefined;
      gelöscht ||= l.stufe !== 3 && l.aus > 0;
      if (gelöscht && l.aus > 4 && b) nah0 ||= m!.frei.length === 2;
      if (b && b.fertig < Infinity) fertig ??= l.aus;
      return fertig !== null;
    });
    assert.ok(gelöscht);
    assert.equal(nah0, gut, 'nur dann rückt sie heran');
    assert.ok(gut ? fertig! > 5 : fertig! < 4.5, `${gut}: ${fertig}`);
  }
});
