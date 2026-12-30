// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brände, ersatz, lage, stülpt, tippt } from '../src/sim/streichholz.ts';
import { gebunden, gespanne, hilftHeben, kranOrt, tauscher, trupps, wünscht } from '../src/sim/holztausch.ts';
import { platzFür, zurStrecke } from '../src/sim/holzplatz.ts';
import { aufstellung } from '../src/sim/loeschen/eimerkette.ts';
import { alsNächstes, eimerketten, einsatz } from '../src/sim/loeschke.ts';
import { altholz, späneberg } from '../src/sim/altholz.ts';
import { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';
import { spiel, zündet } from './streichholz-welt.ts';

const nah = hölzer().map((h, i) => ({ i, d: Math.hypot(h.x + 262, h.z - 8), m: h.mütze })).filter((h) => !h.m).sort((a, b) => a.d - b.d).map((h) => h.i);
/** Eine Welt, in der diese Hölzer eben gebrannt haben und nur zum Teil noch stehen */
function welt(stunde: number, reste: readonly (readonly [i: number, rest: number])[], wetter: 'klar' | 'sturm' = 'klar'): World {
  const w = new World();
  w.weather.auto = false;
  w.weather.set(wetter, 1e9);
  w.hour = stunde;
  for (let k = 0; k < 40; k++) w.step(1 / 20);
  for (const [i, rest] of reste) zündet(w, i, rest);
  for (let k = 0; k < 20; k++) w.step(1 / 20);
  assert.equal([...ersatz(w)].length, reste.length);
  return w;
}
const bis = (w: World, sek: number, wahr: () => boolean): boolean => {
  for (let k = 0; k < sek * 20 && !wahr(); k++) w.step(1 / 20);
  return wahr();
};
const fern = (i: number, k: number): number => Math.hypot(hölzer()[i]!.x - hölzer()[k]!.x, hölzer()[i]!.z - hölzer()[k]!.z);
/** Die Nachbarn eines Holzes, die brennen können, der nächste zuerst */
const neben = (i: number): number[] => nah.filter((k) => k !== i).sort((a, b) => fern(a, i) - fern(b, i));
const entfacht = (w: World, i: number): void => { for (let k = 0; k < 3; k++) tippt(w, i); };
const flammen = (w: World): number[] => [...brände(w)].filter(([, l]) => l.stufe === 3).map(([i]) => i);
const fertig = (w: World): boolean => ![...ersatz(w)].length && !tauscher(w).size;

test('Holztausch: Auch nachts steht nach drei Minuten ein neues Streichholz, und danach ist jeder wieder daheim', () => {
  const w = welt(23, [[nah[0]!, 0.2]]), daheim = w.people.list.filter((p) => p.inside && p.circle.region === 'streichholzwald').map((p) => p.name);
  assert.ok(bis(w, 180, () => !!trupps(w).length));
  assert.equal(trupps(w).length, 1);
  assert.ok(bis(w, 180, () => lage(w, nah[0]!).rest === 1), trupps(w)[0]?.phase);
  assert.ok(bis(w, 120, () => fertig(w)));
  for (const p of w.people.list) if (daheim.includes(p.name)) assert.ok(p.inside, `${p.name}: ${p.note}`);
});

test('Holztausch: Bei viel Arbeit sind es höchstens drei Trupps zu viert, und am Ende fehlt keines', () => {
  const w = welt(14, nah.slice(0, 9).map((i, k) => [i, k % 3 ? 0.2 : 0.6] as const));
  let viele = 0, leute = 0;
  assert.ok(bis(w, 900, () => ((viele = Math.max(viele, trupps(w).length)), (leute = Math.max(leute, ...trupps(w).map((t) => t.leute.length))), fertig(w))));
  assert.ok(viele > 1 && viele <= 3 && leute <= 4, `${viele} Trupps, ${leute} Leute`);
  assert.ok(altholz(w).haufen.length > 3 || späneberg(w) > 0, 'die alten Stummel sind nirgends');
});

test('Holztausch: Brennt es neben ihnen, stellen sie nur hin, was an der Klammer hängt. Dann löschen sie, und danach geht es weiter', () => {
  const w = welt(14, [[nah[0]!, 0.2], [nah[1]!, 0.2]]);
  assert.ok(bis(w, 200, () => trupps(w)[0]?.phase === 'richtet'));
  entfacht(w, neben(trupps(w)[0]!.hölzer[0]!).find((k) => k !== nah[0] && k !== nah[1])!);
  assert.ok(bis(w, 15, () => trupps(w)[0]!.phase === 'stampft'), trupps(w)[0]?.phase);
  const brennt = (): boolean => [...brände(w)].some(([, l]) => l.stufe === 3);
  if (brennt()) {
    const { t } = trupps(w)[0]!;
    for (let k = 0; k < 20 && brennt(); k++) w.step(1 / 20);
    if (brennt()) assert.equal(trupps(w)[0]!.t, t);
  }
  assert.ok(bis(w, 600, () => fertig(w) && !einsatz(w).size), trupps(w)[0]?.phase);
});

test('Holztausch: Brennt es neben dem Kran, kommt die Eimerkette. Wer ein Holz hält, ist nicht dabei, und die Reihe steht neben dem Gespann', () => {
  const leer = welt(11, []), w = welt(11, [[nah[18]!, 0.2]]);
  assert.ok(bis(w, 260, () => trupps(w)[0]?.phase === 'richtet'));
  Object.assign(leer.viewer, w.viewer);
  const eng = (l: ReturnType<typeof aufstellung>): boolean => !!l && l.some((p) => gespanne(w).some((g) => zurStrecke(p.x, p.z, ...g) <= 1.5));
  // Hier stünde die Reihe sonst im Gespann.
  const i = nah.find((k) => k !== nah[18] && eng(aufstellung(leer, k, 8)) && aufstellung(w, k, 8))!, hält = new Set(trupps(w)[0]!.leute.filter((p) => gebunden(w, p)));
  assert.ok(hält.size && !eng(aufstellung(w, i, 8)));
  alsNächstes(w, 'eimer');
  for (let k = 0; k < 3; k++) tippt(w, i), bis(w, 0.2, () => false);
  let kette = false;
  assert.ok(bis(w, 120, () => {
    for (const p of hält) if (gebunden(w, p)) assert.ok(!einsatz(w).has(p), p.name);
    kette ||= !!eimerketten(w)[0]?.eimer.length;
    return !lage(w, i).stufe;
  }));
  assert.ok(kette);
  assert.ok(bis(w, 400, () => fertig(w) && !einsatz(w).size), trupps(w)[0]?.phase);
});

test('Holztausch: Das erste neue Holz steht, während es anderswo noch brennt. Neben einer Flamme arbeitet niemand', () => {
  const a = nah[0]!, weg = nah.filter((k) => fern(k, a) > 40), b = weg[0]!, an = [neben(b)[0]!, ...weg.filter((k) => fern(k, b) > 20).slice(0, 7)], w = welt(14, [[a, 0.2], [b, 0.2]]), löschke = w.people.list.find((p) => p.name === 'Brandwart Löschke')!;
  for (const i of an) entfacht(w, i);
  // Ohne Löschke löscht niemand, und alle brennen gut vier Minuten.
  assert.ok(bis(w, 200, () => {
    löschke.visible = false;
    for (const t of trupps(w)) if (kranOrt(t) && t.klapp > 0) for (const i of flammen(w)) {
      const { x, z } = hölzer()[i]!, k = kranOrt(t);
      assert.ok(fern(i, t.hölzer[0] ?? a) >= 8 && Math.hypot(k.x - x, k.z - z) >= 4, t.phase);
    }
    assert.ok(trupps(w).length < 2);
    return lage(w, a).rest === 1;
  }), trupps(w)[0]?.phase);
  assert.equal(flammen(w).length, an.length);
  assert.ok(lage(w, b).rest < 1 && lage(w, b).platz === 'holz');
  assert.match(wünscht(w, b)!, /zu nah/);
});

test('Holztausch: Brennt es neben dem Stummel, den zwei schon festhalten, bleibt am Ende trotzdem keiner stecken', () => {
  const w = welt(14, nah.filter((_, n) => n % 2).slice(0, 24).map((i) => [i, 0.2] as const));
  // Den halten sie für den nächsten Handgriff vom selben Halt aus. Hier brennt es ihm zu nah, dem Gespann aber nicht.
  const zündbar = (): number => {
    for (const t of trupps(w)) if (t.vor?.phase === 'wartet' && t.halt[0]?.i === t.vor.i && t.hölzer.length > 2 && t.phase !== 'klappt' && t.phase !== 'stampft') for (const k of neben(t.vor.i)) {
      const { x, z } = hölzer()[k]!, kran = kranOrt(t);
      if (fern(k, t.vor.i) > 8) break;
      if (lage(w, k).rest === 1 && fern(k, t.hölzer[0]!) > 8.5 && Math.hypot(kran.x - x, kran.z - z) > 5) return k;
    }
    return -1;
  };
  assert.ok(bis(w, 400, () => zündbar() >= 0));
  entfacht(w, zündbar());
  assert.ok(bis(w, 900, () => fertig(w) && !einsatz(w).size), trupps(w).map((t) => t.phase).join());
});

test('Holztausch: Auch ein Sturm, der nicht aufhört, hält sie nicht ab', () => {
  const w = welt(14, [[nah[0]!, 0.2]], 'sturm');
  assert.ok(bis(w, 240, () => lage(w, nah[0]!).rest === 1), trupps(w)[0]?.phase);
});

test('Holztausch: Angetippte Stummel kommen in ihrer Fuhre zuerst dran, und der Satz dazu verspricht nicht mehr', () => {
  const s = spiel(14), { w } = s, viele = nah.slice(0, 12), getippt = [11, 4, 9].map((n) => viele[n]!), sagt = (i: number): string => { const q = s.tipp(i); return 'text' in q ? q.text ?? '' : ''; };
  for (const i of viele) zündet(w, i, 0.2);
  bis(w, 2, () => false);
  const vorgemerkt = /^Vorgemerkt! Ein Trupp kommt hierher, sobald er kann/, neue: number[] = [];
  for (const i of getippt) assert.match(sagt(i), vorgemerkt);
  const merkt = (): void => { for (const i of viele) if (!neue.includes(i) && lage(w, i).rest === 1) neue.push(i); };
  assert.ok(bis(w, 300, () => trupps(w)[0]?.phase === 'klappt'));
  const t = trupps(w)[0]!, fuhre = [...t.hölzer];
  assert.equal(wünscht(w, t.hölzer[0]!), 'Hier wird schon gearbeitet. Bald steht ein neues da.');
  assert.match(sagt(t.hölzer.find((i) => i !== t.hölzer[0] && i !== t.vor?.i)!), vorgemerkt);
  assert.ok(bis(w, 900, () => (merkt(), fertig(w))));
  // Aus seiner Fuhre stellt er zuerst das Angetippte auf.
  assert.deepEqual(neue.filter((i) => fuhre.includes(i)).slice(0, 3).sort(), [...getippt].sort());
  assert.equal(wünscht(w, getippt[0]!), null);
});

test('Holztausch: Brennt es am angetippten Stummel noch zu nah, kommt er dran, sobald es dort aus ist', () => {
  const a = nah.slice(0, 5), b = nah.find((k) => a.every((i) => fern(k, i) > 25))!, k = neben(b)[0]!, w = welt(14, [...a, b].map((i) => [i, 0.2] as const)), löschke = w.people.list.find((p) => p.name === 'Brandwart Löschke')!;
  entfacht(w, k);
  assert.ok(bis(w, 200, () => ((löschke.visible = false), trupps(w)[0]?.phase === 'klappt')));
  const [t] = trupps(w), gerade = t!.hölzer[0]!;
  assert.ok(!t!.hölzer.includes(b) && t!.hölzer.length > 2);
  assert.match(wünscht(w, b)!, /zu nah/);
  stülpt(w, k);
  assert.ok(bis(w, 60, () => t!.hölzer.includes(b) || lage(w, gerade).rest === 1));
  assert.ok(bis(w, 400, () => lage(w, b).rest === 1));
  // Davor nur der, an dem sie gerade waren, und höchstens einer, den schon jemand festhielt
  assert.ok(a.filter((i) => lage(w, i).rest === 1).length <= 2);
});

test('Holztausch: Wer mit antippt, dem gehen sie schneller zur Hand', () => {
  const dauert = (hilft: boolean): number => {
    const w = welt(14, [[nah[0]!, 0.2]]), h = hölzer()[nah[0]!]!;
    assert.ok(bis(w, 200, () => trupps(w)[0]?.phase === 'richtet'));
    const von = w.time;
    if (hilft) assert.ok(hilftHeben(w, h));
    assert.ok(bis(w, 20, () => trupps(w)[0]?.phase === 'schwenkt'));
    return w.time - von;
  };
  assert.ok(dauert(true) < dauert(false) - 0.5);
  assert.equal(hilftHeben(welt(14, []), { x: 0, z: 0 }), null);
});

test('Holztausch: Hält ein Feuer sie auf, hilft auch kein Tipp, und das sagt er auch', () => {
  const w = welt(14, [[nah[0]!, 0.2]]);
  assert.ok(bis(w, 200, () => trupps(w)[0]?.phase === 'klappt'));
  entfacht(w, neben(nah[0]!)[0]!);
  assert.ok(bis(w, 2, () => trupps(w)[0]!.feuer));
  assert.match(hilftHeben(w, hölzer()[nah[0]!]!)!, /brennt es zu nah/);
  assert.equal(trupps(w)[0]!.schub, 0);
});

test('Holztausch: Springt die Uhr mitten hinein, machen sie es fertig', () => {
  const w = welt(14, [[nah[0]!, 0.2]]);
  assert.ok(bis(w, 200, () => trupps(w)[0]?.phase === 'sägt'));
  w.hour = 3;
  assert.ok(bis(w, 240, () => fertig(w)), trupps(w)[0]?.phase);
});

test('Holztausch: Der Halt neben einem Holz hat Luft zu den Nachbarn', () => {
  const [i] = nah, h = hölzer()[i!]!, p = platzFür(i!, [[h.x + 18, h.z + 3], [h.x + 2, h.z + 1]]);
  assert.ok(p.liegt >= 0 && p.arm >= 0 && !p.oben, JSON.stringify(p));
});

test('Holztausch: Was sich ein Trupp vorgenommen hat, lässt sich nicht noch einmal anzünden', () => {
  const i = nah[0]!, w = welt(11, [[i, 0.2]]);
  assert.ok(bis(w, 240, () => trupps(w)[0]?.phase === 'klappt'));
  for (let k = 0; k < 60; k++) k % 5 || tippt(w, i), w.step(1 / 20), assert.equal(lage(w, i).stufe, 0);
  assert.ok(bis(w, 180, () => lage(w, i).rest === 1));
});
