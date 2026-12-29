// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAME } from '../src/regions/streichholzwald/feuerwache/life.ts';
import { DAHEIM, HEBT, SITZT, fahrt, löscherSeit, sein } from '../src/sim/loeschen/kerzenloescher.ts';
import { einsatz, gähntMüde, geweckt, leise } from '../src/sim/loeschke.ts';
import { lage } from '../src/sim/streichholz.ts';
import { spiel, zünde } from './streichholz-welt.ts';

test('An dem Holz neben der Wache hilft der Kerzenlöscher vom Turm, auch wenn nur dieses brennt', () => {
  for (const stunde of [3, 17]) {
    const s = spiel(stunde), { w, run } = s, i = sein();
    zünde(s, i);
    let aus = -1, los = 0, funke = Infinity;
    run(200, () => {
      const q = lage(w, i), t = löscherSeit(w);
      if (t > 0 && t < 0.068) los++;
      if (aus < 0 && q.stufe !== 3) aus = t;
      if (q.schnee >= 0 && q.schnee < Infinity) funke = Math.min(funke, t);
      return !einsatz(w).size && q.mütze !== null;
    });
    assert.equal(los, 1);
    assert.ok(aus >= SITZT && aus < SITZT + 0.2, `ging bei ${aus} aus`);
    assert.ok(funke > HEBT && funke < Infinity, 'heraus hüpft er erst, wenn der Deckel fort ist');
    assert.ok(lage(w, i).mütze !== null);
    run(DAHEIM);
    assert.equal(löscherSeit(w), Infinity);
  }
});

test('Ist sein Holz schon angebrannt, reicht er nicht hin, und es geht wie an jedem anderen', () => {
  const s = spiel(17), { w, run, l } = s, i = sein(), { visible } = l;
  // Ohne Löschke löscht niemand, und es brennt an.
  zünde(s, i), run(700, () => { l.visible = false; return lage(w, i).rest < 0.8; });
  l.visible = visible;
  run(200, () => { assert.equal(löscherSeit(w), Infinity); return lage(w, i).stufe === 0 && !einsatz(w).size; });
  assert.ok(lage(w, i).stufe === 0 && !lage(w, i).funke);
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
