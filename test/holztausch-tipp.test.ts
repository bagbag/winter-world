// Rechenzeit: 15 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trupps } from '../src/sim/holztausch.ts';
import { ersatz, tippt } from '../src/sim/streichholz.ts';
import type { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';
import { spiel } from './streichholz-welt.ts';

/** Ein kalter Stummel, ohne ihn erst minutenlang abbrennen zu lassen */
function stumpf(w: World, i: number): void {
  const { set } = Map.prototype;
  let b: Record<string, number> = {};
  Map.prototype.set = function (k: unknown, v: unknown) { if (k === i && v && typeof v === 'object' && 'zehrt' in v) b = v as typeof b; return set.call(this, k, v); };
  try { tippt(w, i); } finally { Map.prototype.set = set; }
  Object.assign(b, { stufe: 3, zeit: w.time - 300, aus: w.time + 0.3, geholt: w.time + 0.4, zehrt: w.time + 0.3, brannte: b['zäh']! + 24 * 0.8, trotz: 0 });
}

test('„Hau ruck“, während zwei noch den alten Stummel tragen: Die Welt läuft weiter', () => {
  const { w, port } = spiel(14), frei = hölzer().map((h, i) => [h, i] as const).filter(([h]) => !h.mütze).map(([, i]) => i), schon = new Set<number>();
  for (let k = 0; k < 24; k++) stumpf(w, frei[(k * 7 + 115) % frei.length]!);
  for (let t = 0; t < 130; t += 1 / 30) {
    w.step(1 / 30);
    port.tick();
    for (const q of trupps(w)) {
      const i = q.hölzer[0]!;
      if (q.phase !== 'packt' || q.vor?.phase !== 'trägt' || q.vor.i !== i || q.vor.vorbei || schon.has(i)) continue;
      schon.add(i);
      port.ask({ kind: 'baum', at: hölzer()[i]! });
    }
  }
  assert.ok(schon.size > 3 && [...ersatz(w)].length < 24, `${schon.size} Tipps`);
});
