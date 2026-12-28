import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Quality } from '../src/view/engine.ts';
import { Stufe } from '../src/view/stufe.ts';

/** Spielt `sec` Sekunden ab. `fps` nennt die Bildrate je Stufe, zurück kommen alle Wechsel mit ihrer Zeit. */
function play(s: Stufe, sec: number, fps: (q: Quality, t: number) => number, still = (_: number): boolean => true): [number, Quality][] {
  const out: [number, Quality][] = [];
  for (let t = 0; t < sec; ) {
    const raw = 1 / fps(s.level, t);
    t += raw;
    if (s.frame(raw, still(t))) out.push([Math.round(t), s.level]);
  }
  return out;
}

test('Ein Ruckler beim Laden senkt die Stufe nur vorübergehend', () => {
  const s = new Stufe('hoch'), turns = play(s, 60, (_, t) => (t < 6 ? 20 : 60));
  assert.deepEqual(turns.map(([, q]) => q), ['mittel', 'hoch']);
  assert.equal(s.level, 'hoch');
});

test('Reicht die Karte nicht, werden die Versuche nach oben immer seltener', () => {
  const s = new Stufe('hoch'), turns = play(s, 3600, (q) => (q === 'hoch' ? 25 : 60)), up = turns.filter(([, q]) => q === 'hoch').map(([t]) => t);
  assert.ok(up.length >= 3 && up.length <= 10, `${up.length} Versuche in einer Stunde`);
  // Die Zeiten sind auf Sekunden gerundet.
  for (let i = 2; i < up.length; i++) assert.ok(up[i]! - up[i - 1]! >= up[i - 1]! - up[i - 2]! - 2, `Abstände ${up}`);
  // Jeder Versuch endet nach höchstens drei Sekunden.
  turns.forEach(([t, q], i) => q === 'hoch' && assert.ok(turns[i + 1]![0] - t <= 3, `ab ${t} s zu lange zäh`));
});

test('Hinauf geht es nur, wenn es nicht auffällt, und nie über die Obergrenze', () => {
  const s = new Stufe('mittel'), turns = play(s, 120, (_, t) => (t < 6 ? 20 : 60), (t) => t > 90);
  assert.deepEqual(turns.map(([, q]) => q), ['niedrig', 'mittel']);
  assert.ok(turns[1]![0] >= 90);
});

test('Bei 30 bis 45 Bildern je Sekunde bleibt alles, wie es ist', () => {
  const s = new Stufe('hoch');
  assert.deepEqual(play(s, 300, () => 42), []);
});
