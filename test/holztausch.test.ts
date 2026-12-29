// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brände, ersatz, lage, tippt } from '../src/sim/streichholz.ts';
import { gebunden, gespanne, hilftHeben, tauscher, trupps } from '../src/sim/holztausch.ts';
import { platzFür, zurStrecke } from '../src/sim/holzplatz.ts';
import { aufstellung } from '../src/sim/loeschen/eimerkette.ts';
import { alsNächstes, eimerketten, einsatz } from '../src/sim/loeschke.ts';
import { altholz, späneberg } from '../src/sim/altholz.ts';
import { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';

const nah = hölzer().map((h, i) => ({ i, d: Math.hypot(h.x + 262, h.z - 8), m: h.mütze })).filter((h) => !h.m).sort((a, b) => a.d - b.d).map((h) => h.i);
/** Eine Welt, in der diese Hölzer eben gebrannt haben und nur zum Teil noch stehen */
function welt(stunde: number, reste: readonly (readonly [i: number, rest: number])[]): World {
  const w = new World();
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = stunde;
  for (let k = 0; k < 40; k++) w.step(1 / 20);
  for (const [i, rest] of reste) zündet(w, i, rest);
  for (let k = 0; k < 20; k++) w.step(1 / 20);
  assert.equal([...ersatz(w)].length, reste.length);
  return w;
}
/** Wie `tippt`, aber es hat schon fast genug gebrannt: Der Zustand eines Holzes entsteht erst beim ersten Tipp. */
function zündet(w: World, i: number, rest: number): void {
  const { set } = Map.prototype;
  let b: Record<string, unknown> = {};
  Map.prototype.set = function (k: unknown, v: unknown) {
    if (k === i && v && typeof v === 'object' && 'zehrt' in v) b = v as typeof b;
    return set.call(this, k, v);
  };
  try {
    tippt(w, i);
  } finally {
    Map.prototype.set = set;
  }
  Object.assign(b, { stufe: 3, zeit: w.time - 300, aus: w.time + 0.3, geholt: w.time + 0.4, zehrt: w.time + 0.3, brannte: (b.zäh as number) + 24 * (1 - rest), trotz: 0 });
}
const bis = (w: World, sek: number, wahr: () => boolean): boolean => {
  for (let k = 0; k < sek * 20 && !wahr(); k++) w.step(1 / 20);
  return wahr();
};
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

test('Holztausch: Brennt es unterwegs, stellen sie nur hin, was an der Klammer hängt. Dann löschen sie, und danach geht es weiter', () => {
  const w = welt(14, [[nah[0]!, 0.2], [nah[1]!, 0.2]]);
  assert.ok(bis(w, 200, () => trupps(w)[0]?.phase === 'richtet'));
  for (let k = 0; k < 3; k++) tippt(w, nah[8]!);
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
