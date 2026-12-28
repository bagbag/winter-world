// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { DAY_SECONDS, STEP } from '../src/sim/world.ts';
import { inRect, marketSolids } from '../src/world/layout.ts';
import { onMarket, runTo, settled } from './market-welt.ts';

test('Sturm und Zeitsprünge lösen Schlangen, Plätze und Karussell sauber auf', () => {
  const w = settled(), m = w.market;
  runTo(w, 18);
  w.weather.set('sturm', 1e9);
  for (let t = 0; t < 60; t += STEP) w.step(STEP);
  assert.ok(m.booths.every((b) => b.open < 0.5 && !b.line.length), 'Klappen unten, keine Schlange');
  assert.ok(m.spots.every((s) => !s.who) && m.carousel.seats.every((s) => !s), 'niemand bleibt im Sturm sitzen');
  w.weather.set('klar', 1e9);
  for (let i = 0; i < 12; i++) {
    w.hour = [12, 2, 19, 7, 16, 23, 11, 20, 3, 15, 21.1, 5][i]!;
    for (let t = 0; t < 40; t += STEP) w.step(STEP);
  }
  w.hour = 3;
  for (let t = 0; t < 90; t += STEP) w.step(STEP);
  assert.ok(m.booths.every((b) => b.open < 0.05 && !b.line.length), 'nachts zu');
  assert.ok(m.spots.every((s) => !s.who) && m.carousel.seats.every((s) => !s) && !m.carousel.line.length, 'nichts bleibt belegt');
  runTo(w, 12);
  assert.ok(m.booths.every((b) => b.open > 0.95 && b.staffed), 'am nächsten Tag läuft der Markt');
});

test('Zeitsprünge: der Markt passt nach wenigen Sekunden zur Uhrzeit, und niemand erscheint aus dem Nichts', { timeout: 300_000 }, () => {
  const w = settled(), m = w.market, zebra = () => [...w.traffic.zebraPeds].reduce((a, b) => a + b, 0);
  const close = new Map<string, number>();
  const before = new Map<number, { x: number; z: number; alpha: number }>();
  const run = (sec: number) => {
    for (let t = 0; t < sec; t += STEP) {
      w.step(STEP);
      for (const p of w.people.list) {
        const q = before.get(p.id);
        if (q && onMarket(p)) {
          assert.ok(Math.abs(p.alpha - q.alpha) < 0.15, `${p.name} ploppt auf`);
          assert.ok(q.alpha < 0.1 || Math.hypot(p.x - q.x, p.z - q.z) < 0.25, `${w.hour.toFixed(2)}: ${p.name} (${p.note}) versetzt sich sichtbar`);
        }
        before.set(p.id, { x: p.x, z: p.z, alpha: p.alpha });
      }
      const st = w.people.list.filter((p) => p.visible && p.kind !== 'fuchs' && onMarket(p));
      const now = new Set<string>();
      for (const p of st) {
        if (p.lift < 0.05 && !m.carousel.seats.includes(p)) for (const r of marketSolids) assert.ok(!inRect(r, p.x, p.z, 0.02), `${p.name} (${p.note}) steckt nach dem Sprung in ${JSON.stringify(r)}`);
        for (const q of st) if (q.id > p.id && p.pose !== 'geh' && q.pose !== 'geh' && Math.hypot(p.x - q.x, p.z - q.z) < 0.34) {
          const k = `${p.name} (${p.note}) / ${q.name} (${q.note})`;
          now.add(k);
          close.set(k, (close.get(k) ?? 0) + STEP);
          assert.ok(close.get(k)! < 3, `${w.hour.toFixed(2)}: ${k} stehen ineinander`);
        }
      }
      for (const k of close.keys()) if (!now.has(k)) close.delete(k);
    }
  };
  const fits = (h: number, how: string) => {
    const open = h > 8.3 && h < 21.2, crowd = w.people.list.filter((p) => p.visible && p.kind !== 'fuchs' && onMarket(p)).length, at = `${how} ${h} Uhr`;
    assert.deepEqual(m.booths.map((b) => (b.open > 0.95 && b.staffed) || (b.open < 0.05 && !b.staffed ? false : 'halb')), m.booths.map(() => open), `${at}: Buden`);
    assert.equal(m.carousel.staffed, h > 8.7 && h < 21.2, `${at}: Karussell`);
    if (h >= 12 && h < 20) assert.ok(crowd >= 28, `${at}: nur ${crowd} Leute`);
    if (!open) assert.ok(crowd <= 6 && m.spots.every((s) => !s.who) && m.carousel.seats.every((s) => !s) && m.booths.every((b) => !b.line.length), `${at}: noch ${crowd} Leute`);
    if (open) assert.ok(m.booths.every((b) => b.stock >= 5), `${at}: leere Auslage ${m.booths.map((b) => b.stock)}`);
  };
  run(7);
  fits(w.hour, 'Weltbeginn');
  for (const h of [3, 9, 12, 18, 23, 18, 12, 9, 3, 18.2, 3, 12, 23, 9, 18]) {
    w.hour = h;
    run(7);
    fits(h, 'Sprung auf');
    run(9);
  }
  // So stellt der Zeitregler: Die Zeit läuft schnell bis zur gewünschten Stunde.
  for (const h of [23, 3, 9, 18.2]) {
    w.dayRate = (6 * DAY_SECONDS) / 24;
    while (Math.abs(w.hour - h) > 0.15) run(STEP);
    w.dayRate = 1;
    w.hour = h;
    run(7);
    fits(h, 'Vorspulen auf');
  }
  // Abgebrochene Wege dürfen keinen Zebrastreifen belegt lassen.
  w.hour = 3;
  run(150);
  assert.ok(zebra() <= w.people.list.filter((p) => p.visible).length && [...w.traffic.zebraPeds].every((n) => n >= 0));
  assert.equal(m.spots.filter((s) => s.who).length, 0);
});

test('Zeitsprung auf 19.5 Uhr: der Chor steht auf der Bühne und singt', () => {
  const w = settled();
  w.hour = 11.5;
  for (let t = 0; t < 6; t += STEP) w.step(STEP);
  assert.equal(w.market.music, 'bläser');
  w.hour = 19.5;
  for (let t = 0; t < 6; t += STEP) w.step(STEP);
  assert.equal(w.market.music, 'chor');
});
