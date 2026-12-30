// Rechenzeit: 20 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { szenen } from '../src/sim/loeschke.ts';
import { ersatz, lage, zündeAlle } from '../src/sim/streichholz.ts';
import { bisFertig, spiel, zünde } from './streichholz-welt.ts';

test('Alle auf einmal, wenn schon Stummel stehen: Sie bleiben Stummel', () => {
  const s = spiel(17), { w, run } = s;
  // Niemand kommt, bis die ersten abgebrannt sind.
  for (const k of [0, 30, 60, 90, 120, 150]) zünde(s, s.nah[k]!);
  const { visible } = s.l;
  run(700, () => { s.l.visible = false; return s.nah.some((i) => lage(w, i).rest < 0.1); });
  s.l.visible = visible;
  run(60, () => [...ersatz(w)].some(({ i }) => lage(w, i).rest < 0.1));
  const vorher = [...ersatz(w)].map(({ i }) => [i, lage(w, i).rest] as const), i = vorher.find(([, r]) => r < 0.3)![0];
  assert.ok(zündeAlle(w));
  const noch = new Map(vorher);
  // Das Sägewerk wartet nicht, bis alles aus ist. Bis der Trupp eines absägt, bleibt es, wie es war.
  run(60, () => { for (const [k, r] of noch) { const l = lage(w, k); if (l.platz === 'leer') noch.delete(k); else assert.ok(l.rest <= r, 'auch angebranntes wird nicht wieder ganz'); if (k === i) assert.equal(l.stufe, 0); } return false; });
  assert.ok(bisFertig(s) > 12);
});

test('Alle auf einmal: Tagsüber und abends kommt jedes Mittel dran, und keines nimmt den anderen den Platz weg', () => {
  const s = spiel(8), { w, run } = s, je = new Map<string, Set<number>>();
  zündeAlle(w);
  run(380, () => { for (const q of szenen(w)) if (q.mittel && q.mittel !== 'löscher' && (q.tat === 'mittel' || q.tat === 'panne')) je.set(q.mittel, (je.get(q.mittel) ?? new Set()).add(q.holz)); return w.hour > 22; });
  const zahl = Object.fromEntries([...je].map(([a, h]) => [a, h.size])), summe = Object.values(zahl).reduce((a, b) => a + b, 0);
  assert.deepEqual(Object.keys(zahl).sort(), ['eimer', 'eistee', 'pumpe', 'schlauch', 'schnee']);
  assert.ok(Object.values(zahl).every((n) => n > 1 && n <= summe * 0.55), JSON.stringify(zahl));
});
