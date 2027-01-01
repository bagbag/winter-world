import test from 'node:test';
import assert from 'node:assert/strict';
import { LÄNGSTER, World } from '../src/sim/world.ts';

/** In welche Schritte `advance` ein Bild von `ms` teilt */
function schritte(ms: number): number[] {
  const w = new World(), out: number[] = [];
  w.step = (dt) => void out.push(dt);
  w.advance(ms / 1000);
  return out;
}

test('Wer knapp unter 30 Bildern je Sekunde liegt, rechnet die Welt je Bild nur einmal', () => {
  // Auch 41,7 ms: Das sind fünf Bilder eines Bildschirms mit 120 Hz.
  for (const ms of [8.3, 16.7, 33.3, 33.4, 36, 40, 41.7]) assert.equal(schritte(ms).length, 1, `${ms} ms`);
});

test('Lange Bilder werden geteilt, und es geht keine Zeit verloren', () => {
  for (const ms of [33.4, 50, 66.7, 100, 250]) {
    const s = schritte(ms);
    assert.ok(Math.max(...s) <= LÄNGSTER + 1e-9, `${ms} ms`);
    assert.ok(Math.abs(s.reduce((a, b) => a + b, 0) - ms / 1000) < 1e-9, `${ms} ms`);
  }
  assert.ok(Math.abs(schritte(5000).reduce((a, b) => a + b, 0) - 0.25) < 1e-9, 'gekappt');
});
