// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { STOCK, horseAt } from '../src/sim/market.ts';
import { STEP } from '../src/sim/world.ts';
import { inRect, marketSolids, walk } from '../src/world/layout.ts';
import { onMarket, runTo, settled } from './market-welt.ts';

test('Gassen: kein Weg führt durch feste Dinge', () => {
  for (const n of walk)
    for (const l of n.links)
      for (let i = 1; i < l.pts.length; i++) {
        const [ax, az] = l.pts[i - 1]!, [bx, bz] = l.pts[i]!, d = Math.hypot(bx - ax, bz - az);
        for (let s = 0; s <= d; s += 0.1) {
          const x = ax + ((bx - ax) * s) / d, z = az + ((bz - az) * s) / d;
          for (const r of marketSolids) assert.ok(!inRect(r, x, z, 0.3), `Weg ${n.id}→${l.to} streift ${JSON.stringify(r)} bei ${x.toFixed(2)},${z.toFixed(2)}`);
        }
      }
});

test('zwei Markttage mit Schnee: öffnen, anstehen, kaufen, reiten, singen, schließen', { timeout: 300_000 }, () => {
  const w = settled(), m = w.market;
  const n: Record<string, number> = {};
  w.on((k) => (n[k] = (n[k] ?? 0) + 1));
  const wait = new Map<number, number>(), close = new Map<string, number>(), crowd: number[] = Array(24).fill(0), samples: number[] = Array(24).fill(0);
  let riders = 0, step = 0;
  const still = (p: { pose: string }) => p.pose !== 'geh';
  runTo(w, 5);
  const check = () => {
    if (step++ % 5) return;
    const at = `T${w.day} ${w.hour.toFixed(2)}`;
    const l = w.people.list.filter((p) => p.visible && p.kind !== 'fuchs' && onMarket(p));
    crowd[Math.floor(w.hour)]! += l.length;
    samples[Math.floor(w.hour)]!++;
    for (const p of l) {
      const seat = m.carousel.seats.indexOf(p), up = p.lift > 0.05 || seat >= 0;
      if (!up) for (const r of marketSolids) assert.ok(!inRect(r, p.x, p.z, 0.02), `${at}: ${p.name} (${p.note}) steckt in ${JSON.stringify(r)} bei ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
      if (m.carousel.mounted.has(p)) {
        riders++;
        const h = horseAt(seat, m.carousel.ang);
        assert.ok(Math.hypot(h.x - p.x, h.z - p.z) < 0.05, `${at}: ${p.name} sitzt neben dem Pferd`);
        if (m.carousel.v > 0.5) assert.ok(Math.abs(p.y - h.y) < 0.15, `${at}: ${p.name} schwebt ${(p.y - h.y).toFixed(2)}`);
      }
    }
    // Wer länger steht, braucht seinen eigenen Platz.
    const st = l.filter(still);
    const now = new Set<string>();
    for (let a = 0; a < st.length; a++)
      for (let b = a + 1; b < st.length; b++)
        if (Math.hypot(st[a]!.x - st[b]!.x, st[a]!.z - st[b]!.z) < 0.34) {
          const k = `${st[a]!.name} (${st[a]!.note}) / ${st[b]!.name} (${st[b]!.note})`;
          now.add(k);
          close.set(k, (close.get(k) ?? 0) + 5 * STEP);
          assert.ok(close.get(k)! < 3, `${at}: ${k} stehen ineinander bei ${st[a]!.x.toFixed(1)},${st[a]!.z.toFixed(1)}`);
        }
    for (const k of close.keys()) if (!now.has(k)) close.delete(k);
    m.booths.forEach((b, i) => {
      assert.ok(b.stock >= 0 && b.stock <= STOCK && b.line.length <= 4, `Bude ${i}`);
      for (const p of b.line) wait.set(p.id, (wait.get(p.id) ?? 0) + 5 * STEP);
    });
    for (const [id, t] of wait) {
      assert.ok(t < 90, `${at}: ${w.people.list[id]!.name} steht ewig an (${w.people.list[id]!.note})`);
      if (!m.booths.some((b) => b.line.some((p) => p.id === id))) wait.delete(id);
    }
  };
  runTo(w, 10.8, check);
  assert.deepEqual(m.booths.map((b) => b.open > 0.95), m.booths.map(() => true), 'morgens offen');
  assert.ok(m.booths.every((b) => b.stock >= 8), `Auslage gefüllt: ${m.booths.map((b) => b.stock)}`);
  w.weather.set('schnee', 1e9);
  runTo(w, 23, check);
  assert.ok(m.booths.every((b) => b.open < 0.05 && !b.staffed && !b.line.length), 'nachts zu');
  assert.ok(m.spots.every((s) => !s.who), 'alle Plätze frei');
  assert.ok(m.booths[3]!.stock >= 1, 'eine Wurst bleibt für den Fuchs');
  const before = m.booths[3]!.stock;
  runTo(w, 5, check);
  assert.ok(m.booths[3]!.stock < before, 'der Fuchs war da');
  w.weather.set('klar', 1e9);
  runTo(w, 23, check);
  console.log({ n, sold: m.booths.map((b) => b.sold), riders, letters: m.letters, trees: m.trees, crowd: crowd.map((c, i) => Math.round(c / (samples[i] || 1))).join(' ') });
  assert.ok(m.booths.reduce((a, b) => a + b.sold, 0) > 80, 'es wird verkauft');
  assert.ok(m.booths.every((b) => b.sold > 0), 'jede Bude verkauft etwas');
  assert.ok(n.karussell! > 10 && riders > 500, 'Kinder fahren Karussell');
  assert.ok(n['bläser']! >= 6 && n.chor! >= 2, 'Kapelle und Chor treten auf');
  assert.ok(n.nachschub! > 5, 'Fiete liefert nach');
});
