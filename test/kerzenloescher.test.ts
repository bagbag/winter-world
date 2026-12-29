// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAME } from '../src/regions/streichholzwald/feuerwache/life.ts';
import { DAHEIM, SITZT, fahrt, löscherSeit, sein } from '../src/sim/loeschen/kerzenloescher.ts';
import { einsatz, funkenzug, gähntMüde, geweckt, großerBrand, leise } from '../src/sim/loeschke.ts';
import { alle, brände, lage, zündeAlle } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { spiel, zünde } from './streichholz-welt.ts';

test('Die letzte Flamme gehört dem Kerzenlöscher, auch wenn man sie dauernd antippt', () => {
  const s = spiel(17), { w, run } = s, i = sein();
  zündeAlle(w), run(16);
  assert.equal(lage(w, i).stufe, 3);
  let n = 0, aus = -1, los = 0, prustet = 0, jubel = false;
  run(420, () => {
    if (n++ % 20 === 0 && aus < 0) s.tipp(i);
    if (lage(w, i).prustet < 0.1) prustet++;
    const q = lage(w, i), t = löscherSeit(w);
    if (t > 0 && t < 0.1) {
      los++;
      assert.ok([...brände(w)].every(([k, l]) => k === i || l.stufe !== 3), 'es ist wirklich die letzte');
      assert.equal(funkenzug(w).unterwegs(), 0);
      const da = [...einsatz(w).keys()].filter((e) => Math.hypot(e.x - hölzer()[i]!.x, e.z - hölzer()[i]!.z) < 6);
      assert.ok(da.length > 8 && da.every((e) => da.every((q) => q === e || Math.hypot(e.x - q.x, e.z - q.z) > 0.5)), 'keiner steht im anderen');
    }
    if (aus < 0 && n > 20 && q.stufe !== 3) aus = t;
    if (jubel ||= !!großerBrand(w)?.letztes?.jubelt) assert.ok(!q.funke);
    return alle(w) === null && !einsatz(w).size;
  });
  assert.equal(los, 1);
  assert.ok(prustet > 50, 'jeder Schneeball kommt zurück');
  assert.ok(aus >= SITZT && aus < SITZT + 0.2, `ging bei ${aus} aus`);
  assert.ok(jubel && lage(w, i).rest === 1 && lage(w, i).mütze !== null);
  run(DAHEIM);
  assert.equal(löscherSeit(w), Infinity);
});

test('Ist sein Holz schon ein Stummel, endet es wie sonst auch', () => {
  const s = spiel(17), { w, run } = s, i = sein();
  // Ohne Löschke löscht niemand, und es brennt ganz herunter.
  const { visible } = s.l;
  zünde(s, i), run(200, () => { s.l.visible = false; return lage(w, i).stufe === 0 && lage(w, i).rest < 0.2; });
  s.l.visible = visible;
  assert.ok(lage(w, i).rest < 0.2);
  zündeAlle(w), run(20);
  let jubel = false;
  run(420, () => { jubel ||= !!großerBrand(w)?.letztes?.jubelt; assert.equal(löscherSeit(w), Infinity); return alle(w) === null && !einsatz(w).size; });
  assert.ok(jubel);
});

test('Zündet jemand eines an, während er unterwegs ist, fährt er trotzdem heim, und am Ende ist alles aus', () => {
  const s = spiel(17), { w, run } = s;
  zündeAlle(w), run(400, () => löscherSeit(w) > 1 && löscherSeit(w) < Infinity);
  const neu = s.nah.find((i) => i !== sein() && lage(w, i).rest === 1 && (lage(w, i).mütze ?? 0) > 5)!;
  // Mütze herunter, dann anzünden
  for (let n = 0; n < 5; n++) s.tipp(neu), run(0.3);
  assert.equal(lage(w, neu).stufe, 3);
  run(DAHEIM);
  assert.equal(löscherSeit(w), Infinity);
  run(420, () => alle(w) === null && !einsatz(w).size);
  assert.equal(alle(w), null);
  assert.ok([...brände(w)].every(([, l]) => !l.stufe && !l.funke));
});

test('Beginnt der Dienst mitten im Löschen, zieht sich niemand im Wald um', () => {
  const s = spiel(4.9), { w, run, nah, l } = s;
  let trug = false;
  zünde(s, nah[60]!);
  run(120, () => { const g = geweckt(w, l); assert.ok(g || !trug || l.alpha < 0.2 || !l.visible || l.inside, `${w.hour}`); trug = g; return !einsatz(w).size && lage(w, nah[60]!).mütze !== null; });
  assert.ok(w.hour > 5.8);
});

test('Er fährt vom Turm bis über das Holz und wieder heim, ohne zu springen', () => {
  let v = fahrt(0);
  for (let t = 0; t < DAHEIM + 0.1; t += 1 / 60) { const p = fahrt(t); assert.ok(Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z) < 0.6, `bei ${t}`); v = p; }
  assert.deepEqual(v, { x: 0, y: 0, z: 0 });
});

test('Wer nachts geweckt wird, kommt im Nachthemd, und danach nicht mehr; Löschke gähnt', () => {
  for (const [stunde, nachts] of [[17, false], [23.5, true]] as const) {
    const s = spiel(stunde), { w, run, l, nah } = s, hemd = new Set<string>();
    let gähnt = 0;
    zünde(s, nah[60]!);
    run(120, () => { for (const e of einsatz(w).keys()) if (geweckt(w, e)) hemd.add(e.name); const t = gähntMüde(w, l); if (t > 0 && t < 2.6) gähnt++; return !einsatz(w).size && lage(w, nah[60]!).mütze !== null; });
    assert.equal(hemd.has(NAME), nachts);
    assert.equal(hemd.size > 1, nachts);
    assert.equal(gähnt > 30, nachts);
    assert.ok(w.people.list.every((e) => !geweckt(w, e)));
    assert.equal(leise(w) < 1, nachts);
  }
});
