// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { GESELLE, LEHRLING } from '../src/regions/streichholzwald/saegewerk/fertigung.ts';
import { Shown } from '../src/shown.ts';
import { aufstellung } from '../src/sim/loeschen/eimerkette.ts';
import { alsNächstes, eimerketten, einsatz } from '../src/sim/loeschke.ts';
import type { Person } from '../src/sim/people.ts';
import { SimPort } from '../src/sim/port.ts';
import { lage, zündeAlle } from '../src/sim/streichholz.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { hölzer } from '../src/world/wald.ts';

const spiel = (stunde: number) => {
  const w = new World(network.lines[0]!.trains), shown = new Shown(w), spot = { x: 384, y: -4, z: 33 };
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  w.hour = stunde;
  const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: citySetting(shown).view });
  const run = (sek: number, bis = (): boolean => false): number => { let t = 0; for (; t < sek && !bis(); t += 1 / 15) w.step(1 / 15), port.tick(); return t; };
  run(3);
  const i = hölzer().map((h, k) => [k, Math.hypot(h.x + 270, h.z + 14), h] as const).filter(([k, , h]) => !h.mütze && aufstellung(w, k, 8)).sort((a, b) => a[1] - b[1])[0]![0];
  const tipp = () => port.ask({ kind: 'baum', at: hölzer()[i]! }), zünde = (): void => { alsNächstes(w, 'eimer'); for (let n = 0; n < 3; n++) tipp(), run(0.2); };
  return { w, run, i, tipp, zünde, bild: () => eimerketten(w)[0], grüßt: (p: Person) => port.ask({ kind: 'grüßen', who: [...port.people()].find((id) => port.body(id)?.it === p)! }).text };
};

test('Acht reichen Eimer. Die Flamme fährt bis zum Haufen mit, fliegt zurück und geht vom Wasser aus. Danach steht jeder, wo er war', () => {
  const { w, run, i, zünde, bild } = spiel(11), vorher = new Map(w.people.list.map((e) => [e, { x: e.x, z: e.z, lift: e.lift, hold: e.hold, inside: e.inside, visible: e.visible, script: e.script }]));
  zünde();
  const dabei = new Set<Person>(), fuhr = new Set<number>();
  let meiste = 0, kraft = 0, gegossen = 0, goß = false, lugte = false, vollzählig = true, höchster = 0;
  const t = run(90, () => {
    for (const e of einsatz(w).keys()) dabei.add(e);
    meiste = Math.max(meiste, einsatz(w).size);
    const b = bild(), l = lage(w, i);
    if (b?.fährt) {
      if (b.fährt.hüpft === 1 && !b.fährt.zurück) fuhr.add(b.fährt.eimer);
      lugte ||= b.fährt.lugt !== null;
      kraft ||= l.kraft;
      assert.ok(l.unterwegs && l.kraft === kraft, 'unterwegs wird sie nicht kleiner und nicht größer');
    }
    if (b && !goß && b.gießt !== null) gegossen++;
    goß = b?.gießt != null;
    // Jeder hält immer genau einen Eimer.
    if (b?.eimer.length) vollzählig &&= new Set(b.eimer.map((q) => q.wer)).size === b.eimer.length && b.eimer.length >= 6;
    höchster = Math.max(höchster, b?.eimer[0]?.wer.lift ?? 0);
    return !l.stufe;
  });
  assert.ok(meiste >= 6 && meiste <= 10, `${meiste} Leute`);
  assert.ok(vollzählig);
  assert.ok(lugte && fuhr.has(0) && fuhr.has(7), [...fuhr].join());
  assert.ok(gegossen > 6 && gegossen < 14, `${gegossen}`);
  assert.ok(höchster > 0.5, 'der Chef steht auf dem Tritt');
  assert.ok(t > 35 && t < 75, `${t}`);
  assert.equal(lage(w, i).wer, 'leute');
  assert.ok(![...dabei].some((e) => e.name === GESELLE || e.name === LEHRLING || e.kind === 'kind'));
  run(120, () => !einsatz(w).size);
  assert.equal(einsatz(w).size, 0);
  assert.equal(eimerketten(w).length, 0);
  for (const e of dabei) {
    const v = vorher.get(e)!;
    // Wessen Tagesabschnitt inzwischen gewechselt hat, der ist schon weiter.
    if (e.script === v.script && v.inside && e.inside) assert.ok(Math.hypot(e.x - v.x, e.z - v.z) < 0.1, e.name);
    assert.ok(e.lift < 0.01 || e.lift === v.lift, `${e.name} ${e.lift}`);
    assert.notEqual(e.hold, 'tritt');
  }
});

test('Ein Tipp auf den, der sie gerade hält, oder auf ihr leeres Holz verrät sie. Dann kehrt sie um, und kein Schneeball fliegt', () => {
  const dauer = ['nichts', 'halter', 'holz'].map((was) => {
    const { w, run, i, tipp, zünde, bild, grüßt } = spiel(11);
    zünde();
    run(60, () => bild()?.fährt?.eimer === 2);
    const von = w.time, bälle = w.people.snowballs.length;
    if (was !== 'nichts') assert.equal(was === 'holz' ? tipp().text : grüßt(bild()!.eimer[2]!.wer), 'Da ist sie! Sie fährt im Eimer mit!');
    assert.equal(w.people.snowballs.length, bälle);
    assert.ok(lage(w, i).unterwegs);
    let weit = 0;
    run(40, () => { weit = Math.max(weit, bild()?.fährt?.eimer ?? 0); return !!bild() && !bild()!.fährt; });
    run(0.5);
    assert.equal(weit > 5, was === 'nichts', `${was} ${weit}`);
    assert.ok(!lage(w, i).unterwegs && lage(w, i).stufe === 3);
    return w.time - von;
  });
  assert.ok(dauer[1]! < dauer[0]! - 4 && dauer[2]! < dauer[0]! - 4, dauer.join());
});

test('Brennt mitten in der Fahrt der ganze Wald oder läuft die Hälfte fort, sitzt sie gleich wieder auf ihrem Holz', () => {
  for (const was of ['alle', 'fort']) {
    const { w, run, i, zünde, bild } = spiel(11);
    zünde();
    run(60, () => bild()?.fährt?.eimer === 3);
    if (was === 'alle') zündeAlle(w), run(20, () => !lage(w, i).unterwegs);
    else {
      for (const e of [...einsatz(w).keys()].slice(1, 5)) e.script = (function* () { yield 0; })();
      run(3);
    }
    assert.ok(!lage(w, i).unterwegs && lage(w, i).stufe === 3, was);
    if (was === 'fort') run(90, () => !lage(w, i).stufe), assert.ok(lage(w, i).aus < 1, 'sie wird trotzdem noch gelöscht');
  }
});

test('Nachts holt er dafür niemanden aus dem Bett: Dann kommt der Schlauch', () => {
  const { w, run, i, zünde } = spiel(2);
  zünde();
  let meiste = 0;
  run(80, () => { meiste = Math.max(meiste, einsatz(w).size); assert.equal(eimerketten(w).length, 0); return !lage(w, i).stufe; });
  assert.ok(meiste === 2 && lage(w, i).wer === 'leute', `${meiste}`);
});
