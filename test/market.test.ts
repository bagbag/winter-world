import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { pose } from '../src/core/path.ts';
import { STOCK, horseAt } from '../src/sim/market.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { inRect, marketSolids, walk } from '../src/world/layout.ts';

const HOUR = DAY_SECONDS / 24;
const onMarket = (p: { x: number; z: number }) => p.x > -26.3 && p.x < 2.3 && p.z > -4.2 && p.z < 14.2;
/** Läuft bis zur nächsten vollen Stunde h und ruft bei jedem Schritt `each`. */
const runTo = (w: World, h: number, each: () => void = () => {}) => {
  let left = (((h - w.hour) % 24) + 24) % 24 || 24;
  for (left *= HOUR; left > 0; left -= STEP) {
    w.step(STEP);
    each();
  }
};
const settled = (kind: 'klar' | 'schnee' = 'klar'): World => {
  const w = new World();
  w.weather.auto = false;
  w.weather.set(kind, 1e9);
  return w;
};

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

test('Stromausfall: Karussell hält mit Kindern an, die Kerzen gehen weg, danach läuft alles weiter', () => {
  const w = settled(), m = w.market;
  runTo(w, 16.5);
  while (!(m.carousel.phase === 'fahrt' && m.carousel.v > 0.5)) w.step(STEP);
  const sold = m.booths[2]!.sold, rides = m.carousel.rides;
  w.power.blackout();
  for (let t = 0; t < 12; t += STEP) w.step(STEP);
  assert.equal(m.carousel.v, 0);
  for (let t = 0; t < 45 && w.power.level[2]! < 0.4; t += STEP) w.step(STEP);
  for (let t = 0; t < 60; t += STEP) w.step(STEP);
  assert.ok(m.booths[2]!.sold > sold, 'Kerzen verkauft');
  while (w.power.out) w.step(STEP);
  for (let t = 0; t < 60; t += STEP) w.step(STEP);
  assert.ok(m.carousel.rides > rides, 'fährt wieder');
});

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

test('Schlitten kommt keinem Auto in die Quere', { timeout: 300_000 }, () => {
  const w = settled(), o = pose();
  runTo(w, 9);
  runTo(w, 21, () => {
    const s = w.market.sled;
    if (!s.visible) return;
    for (const c of w.traffic.cars) {
      w.traffic.pose(c, o);
      const dx = s.x - o.x, dz = s.z - o.z, u = Math.abs(dx * o.dx + dz * o.dz), v = Math.abs(-dx * o.dz + dz * o.dx);
      assert.ok(u > c.len / 2 + 0.2 || v > 1, `${w.hour.toFixed(2)}: ${c.name} überfährt den Schlitten bei ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
    }
  });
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
