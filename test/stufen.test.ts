import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Own } from '../src/contract.ts';
import { gemeint, gleich, gleicheWahl, liesWahl, sparsam, ändere } from '../src/stufen.ts';
import { Memory } from '../src/ui/memory.ts';

const scharf: Own = { pixel: 'voll', shadow: 'niedrig', parts: 'niedrig', effects: 'niedrig' };

test('Alte Einstellungen gelten weiter, Kaputtes wird zu Automatisch', () => {
  for (const q of ['auto', 'niedrig', 'mittel', 'hoch'] as const) assert.deepEqual(liesWahl({ quality: q }), { quality: q, own: null });
  for (const own of [undefined, null, 7, {}, { ...scharf, shadow: 'voll' }, { ...scharf, parts: undefined }]) assert.deepEqual(liesWahl({ quality: 'eigene', own }), { quality: 'auto', own: null });
  assert.deepEqual(liesWahl({ quality: 'eigene', own: { ...scharf, fremd: 1 } }), { quality: 'eigene', own: scharf });
});
/** Bildpunkte je CSS-Pixel auf einem Bildschirm dieser Dichte */
const dichte = (dpr: number) => ({ pixel }: Own): number => Math.min(dpr, { niedrig: 1, mittel: 1.25, hoch: 1.5, voll: Infinity }[pixel]);
test('Eine Reihe ändern ergibt „Eigene“, und sieht es aus wie eine Stufe, wieder diese', () => {
  const zwei = dichte(2);
  assert.deepEqual(ändere(gleich('niedrig'), 'pixel', 'voll', zwei), { quality: 'eigene', own: scharf });
  assert.deepEqual(ändere(scharf, 'pixel', 'niedrig', zwei), { quality: 'niedrig' });
  assert.deepEqual(ändere({ ...gleich('mittel'), parts: 'niedrig' }, 'parts', 'hoch', zwei), { quality: 'mittel' });
  assert.deepEqual(ändere({ ...gleich('hoch'), pixel: 'niedrig' }, 'pixel', 'voll', dichte(1.5)), { quality: 'hoch' });
  assert.equal(ändere({ ...gleich('hoch'), pixel: 'niedrig' }, 'pixel', 'voll', zwei).quality, 'eigene');
});
test('Eigenes übersteht Neuladen und den Ausflug zu einer Stufe', () => {
  const data: Record<string, string> = {}, store = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
  new Memory(store).setPrefs(ändere(gleich('niedrig'), 'pixel', 'voll', dichte(2)));
  // Ausprobiert und zurückgenommen: Die Mischung bleibt gemerkt.
  new Memory(store).setPrefs(ändere(scharf, 'pixel', 'niedrig', dichte(2)));
  assert.deepEqual(new Memory(store).prefs.own, scharf);
  new Memory(store).setPrefs({ quality: 'hoch' });
  new Memory(store).setPrefs({ quality: 'eigene' });
  const { prefs } = new Memory(store);
  assert.deepEqual(gemeint(prefs, 'mittel'), scharf);
  // Speicher und Startbild lesen getrennt. Dieselbe Wahl darf nicht als neue gelten, sonst nähme das Laden die Sparsamkeit nach einem Bildverlust zurück.
  assert.ok(gleicheWahl(prefs, liesWahl(JSON.parse(data['tischrand.wahl']!) as object)));
});
test('Die Automatik bestimmt nur, solange sie gewählt ist', () => {
  assert.deepEqual(gemeint({ quality: 'auto', own: scharf }, 'mittel'), gleich('mittel'));
  assert.deepEqual(gemeint({ quality: 'eigene', own: scharf }, 'mittel'), scharf);
});
test('Nach Bildverlusten wird auch Eigenes sparsamer und endet nach zwei Stufen ganz unten', () => {
  assert.equal(sparsam('mittel', 1), 'niedrig');
  assert.equal(sparsam('hoch', 5), 'niedrig');
  const w = { quality: 'eigene', own: { pixel: 'voll', shadow: 'hoch', parts: 'mittel', effects: 'niedrig' } } as const;
  assert.deepEqual(gemeint(w, 'hoch', 0), w.own);
  assert.deepEqual(gemeint(w, 'hoch', 1), { pixel: 'mittel', shadow: 'mittel', parts: 'niedrig', effects: 'niedrig' });
  assert.deepEqual(gemeint(w, 'hoch', 2), gleich('niedrig'));
});
