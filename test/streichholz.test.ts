// Rechenzeit: 15 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { einsatz, schläuche } from '../src/sim/loeschke.ts';
import { bemützt, brände, ersatz, lage, stehtNeu, sägtAb, tippt } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { dabei, spiel, zünde } from './streichholz-welt.ts';

test('Erster Tipp raucht, zweiter glüht, dritter brennt, und ohne weiteren Tipp kühlt es ab', () => {
  const { w, run, nah: [a, b], tipp } = spiel(11);
  assert.ok(tipp(a!).ok);
  assert.equal(lage(w, a!).stufe, 1);
  run(12);
  assert.equal(lage(w, a!).stufe, 0);
  tipp(b!), run(1), tipp(b!);
  assert.equal(lage(w, b!).stufe, 2);
  run(1), tipp(b!);
  assert.equal(lage(w, b!).stufe, 3);
});

test('Löschke versorgt eins nach dem anderen, und danach steht jeder wieder da, wo er war', () => {
  for (const stunde of [11, 23.5]) {
    const s = spiel(stunde), { w, run, nah: n, l, tipp } = s, an = [n[0]!, n[30]!, n[90]!, n[3]!], fertig: number[] = [], vorher = new Map<number, readonly [number, number]>();
    const merkt = (): void => { for (const p of w.people.list) if (![...einsatz(w).keys()].includes(p)) vorher.set(p.id, [p.x, p.z]); };
    const war = new Map<number, readonly [number, number]>();
    let zugleich = 0;
    merkt();
    for (const i of an) for (let k = 0; k < 3; k++) tipp(i), run(0.2);
    run(300, () => {
      for (const p of einsatz(w).keys()) if (!war.has(p.id)) war.set(p.id, vorher.get(p.id)!);
      merkt();
      zugleich = Math.max(zugleich, dabei(w));
      for (const i of an) { const q = lage(w, i); if ((q.mütze !== null || q.schild < Infinity) && !fertig.includes(i)) fertig.push(i); }
      return fertig.length === an.length && !einsatz(w).size;
    });
    // Immer das Nächste: Wer weit weg brennt, wartet am längsten.
    assert.deepEqual([...fertig].sort(), [...an].sort());
    assert.equal(fertig[0], an[0]);
    assert.equal(fertig.at(-1), an[2]);
    assert.equal(einsatz(w).size, 0);
    assert.ok(war.size >= 2, 'er ist nicht allein');
    if (stunde > 20) assert.equal(zugleich, 2, 'nachts löschen sie nur zu zweit');
    assert.equal(l.inside, stunde > 20);
    assert.equal(schläuche(w).length, 0, 'der Schlauch ist wieder im Turm');
    tipp(an[0]!);
    assert.equal(lage(w, an[0]!).stufe, 0);
  }
});

test('Wer hilft, steht danach wieder genau da und tut, was er tat', () => {
  const s = spiel(11), { w, run, nah: [a] } = s, wo = new Map(w.people.list.map((p) => [p.id, [p.x, p.z] as const])), kam = new Map<number, readonly [number, number]>();
  zünde(s, a!);
  run(120, () => {
    for (const p of w.people.list) if (!einsatz(w).has(p)) { if (kam.has(p.id)) assert.ok(Math.hypot(p.x - kam.get(p.id)![0], p.z - kam.get(p.id)![1]) < 1.5, p.name), kam.delete(p.id); wo.set(p.id, [p.x, p.z]); } else if (!kam.has(p.id)) kam.set(p.id, wo.get(p.id)!);
    return lage(w, a!).mütze !== null && !einsatz(w).size;
  });
  assert.equal(einsatz(w).size, 0);
});

test('Eine Flamme wehrt sich: Schnelles Tippen zeigt sie erst, sie lodert wieder auf, und geht nur durch einen Treffer aus', () => {
  const s = spiel(11), { w, run, nah: [a], tipp } = s;
  zünde(s, a!);
  for (let n = 0; n < 8; n++) tipp(a!), run(0.1);
  assert.equal(lage(w, a!).stufe, 3, 'frisch prallt alles ab');
  let klein = false, lodert = false;
  const t = run(25, () => { tipp(a!); klein ||= lage(w, a!).stelltSich; lodert ||= lage(w, a!).lodert < 1; return !lage(w, a!).stufe; });
  assert.ok(klein && lodert && t > 3, `${klein} ${lodert} ${t}`);
  assert.equal(lage(w, a!).wer, 'leute', 'den letzten Treffer setzt, wer schon unterwegs ist');
  assert.ok(lage(w, a!).funke);
  // Weiter tippen zündet nicht wieder an, und Löschke holt sie trotzdem.
  run(30, () => { tipp(a!); assert.equal(lage(w, a!).stufe, 0); return (lage(w, a!).mütze ?? -1) >= 0; });
  assert.ok(lage(w, a!).geholt < Infinity && lage(w, a!).mütze !== null);
  assert.equal([...brände(w)].length, 1, 'nichts springt über');
});

test('Schnell gelöscht ist es nur rußig: Die Mütze putzt es sauber, und ersetzt wird es nicht', () => {
  const s = spiel(11), { w, run, nah: [a] } = s;
  zünde(s, a!);
  run(60, () => (lage(w, a!).mütze ?? -1) >= 0);
  assert.ok(lage(w, a!).ruß > 0.15 && lage(w, a!).rest === 1, `${lage(w, a!).ruß} ${lage(w, a!).rest}`);
  run(5);
  assert.equal(lage(w, a!).ruß, 0);
  assert.equal([...ersatz(w)].length, 0);
});

test('Einer steht auf dem Schlauch: Ein Tipp holt ihn herunter, und ohne Tipp geht es auch', () => {
  const dauer = [true, false].map((hilft) => {
    const s = spiel(11), { w, port, run, nah: [a] } = s;
    zünde(s, a!);
    run(40, () => schläuche(w).some((q) => q.tropft));
    const fuß = [...einsatz(w).keys()].find((p) => p.note.includes('steht auf dem Schlauch'))!;
    assert.ok(fuß);
    if (hilft) assert.equal(port.ask({ kind: 'werfen', at: { x: fuß.x + 1, y: fuß.y, z: fuß.z }, on: null }).text, 'Hoppla! Runter vom Schlauch!');
    const t = run(15, () => schläuche(w).some((q) => q.strahlt));
    run(40, () => lage(w, a!).mütze !== null);
    assert.equal(lage(w, a!).wer, 'leute');
    assert.ok(lage(w, a!).mütze !== null);
    return t;
  });
  assert.ok(dauer[0]! < 1.5 && dauer[1]! > 4 && dauer[1]! < 9, dauer.join(' '));
});

test('Was niemand erreicht, brennt bis zum Stummel ab, bekommt ein Schildchen und wird ersetzt', () => {
  const s = spiel(11), { w, run, nah: n, tipp } = s, an = [n[0]!, n[25]!, n[50]!, n[75]!, n[100]!, n[125]!];
  for (const i of an) zünde(s, i);
  const { visible } = s.l;
  run(700, () => { s.l.visible = false; return an.filter((i) => lage(w, i).rest < 0.1 && !lage(w, i).stufe).length > 1; });
  s.l.visible = visible;
  run(400, () => an.some((i) => lage(w, i).schild < Infinity));
  const ab = an.filter((i) => lage(w, i).schild < Infinity), i = ab[0]!;
  assert.ok(ab.length >= 1 && ab.length < an.length, `${ab.length} Stummel`);
  assert.ok(lage(w, i).rest < 0.3);
  tipp(i), run(1);
  assert.equal(lage(w, i).stufe, 0, 'ein Stummel brennt nicht');
  assert.ok([...ersatz(w)].some((q) => q.i === i && q.stummel && q.platz === 'holz'));
  sägtAb(w, i);
  assert.equal(lage(w, i).platz, 'leer');
  stehtNeu(w, i);
  assert.deepEqual([lage(w, i).platz, lage(w, i).rest], ['holz', 1]);
  assert.ok(![...ersatz(w)].some((q) => q.i === i));
  tipp(i);
  assert.equal(lage(w, i).stufe, 1, 'das neue lässt sich wieder anzünden');
});

test('Das Kind hält sie klein, den letzten Treffer setzt der Trupp', () => {
  const s = spiel(11), { w, run, nah: [a], tipp } = s;
  zünde(s, a!);
  let klein = 0;
  run(60, () => { tipp(a!); if (lage(w, a!).winzig) klein++; return !lage(w, a!).stufe; });
  assert.ok(klein > 5);
  assert.equal(lage(w, a!).wer, 'leute');
});

test('Zweimal auf die Mütze: Sie hüpft, fliegt am Wald vorbei in den Schnee, und erst der nächste Tipp zündelt wieder', () => {
  const { w, run } = spiel(11), liste = hölzer(), i = liste.findIndex((h) => !h.mütze), fest = liste.findIndex((h) => h.mütze);
  bemützt(w, i, { x: liste[i]!.x + 2, y: 1, z: liste[i]!.z });
  run(5);
  assert.equal(tippt(w, i), 'mütze');
  run(6);
  assert.equal(tippt(w, i), 'mütze', 'zu spät: Sie hüpft nur wieder');
  run(1);
  assert.equal(tippt(w, i), 'fort');
  const l = lage(w, i);
  assert.ok(l.mütze === null && l.stufe === 0 && l.landet && Math.hypot(l.landet.x - liste[i]!.x, l.landet.z - liste[i]!.z) > 2);
  run(2);
  assert.deepEqual([tippt(w, i), tippt(w, i), tippt(w, i)], ['raucht', 'glüht', 'brennt']);
  assert.ok(lage(w, i).stups !== null, 'sie liegt noch da');
  for (let n = 0; n < 4; n++) assert.equal(tippt(w, fest), 'mütze'), run(0.3);
});
