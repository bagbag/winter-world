// Rechenzeit: 5 s, simuliert einen halben Markttag
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { MARKET, stalls } from '../src/world/layout.ts';
import { onMarket, runTo, settled } from './market-welt.ts';

test('Verkäufer stehen hinter der Theke auf dem Podest und überall sonst auf dem Boden', () => {
  const w = settled('schnee'), m = w.market;
  runTo(w, 7);
  const oben = new Set<number>(), schippt = new Set<string>();
  runTo(w, 22, () => {
    m.booths.forEach((b, i) => {
      if (!b.staffed) return;
      const s = stalls[i]!, p = w.people.list.find((q) => q.lift > 0 && Math.hypot(q.x - s.x, q.z - s.z) < 0.3);
      if (p && p.lift === MARKET.podest.h) oben.add(i);
    });
    for (const p of w.people.list) {
      if (p.hold !== 'schaufel' || !onMarket(p)) continue;
      schippt.add(p.name);
      assert.equal(p.lift, 0, `${p.name} schwebt beim Schippen`);
    }
  });
  assert.equal(oben.size, stalls.length, 'in jeder Bude steht jemand auf dem Podest');
  assert.ok(schippt.size > 0, 'jemand hat geschippt');
  for (const p of w.people.list) if (/^(Glühwein|Mandel|Kerzen|Brater|Spielzeug|Lebkuchen|Mützen|Sternen)/.test(p.name)) assert.equal(p.lift, 0, `${p.name} schwebt nach Feierabend`);
});
