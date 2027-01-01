import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Own } from '../src/contract.ts';
import { gemeint, gleich, gleicheWahl, liesWahl, sparsam, ändere } from '../src/stufen.ts';
import { Memory } from '../src/ui/memory.ts';
import { Engine } from '../src/view/engine.ts';

const scharf: Own = { pixel: 'voll', shadow: 'niedrig', parts: 'niedrig', effects: 'niedrig' };

test('Alte Einstellungen gelten weiter, Kaputtes wird zu Automatisch', () => {
  for (const q of ['auto', 'niedrig', 'mittel', 'hoch'] as const) assert.deepEqual(liesWahl({ quality: q }), { quality: q, own: null });
  for (const own of [undefined, null, 7, {}, { ...scharf, shadow: 'voll' }, { ...scharf, parts: undefined }]) assert.deepEqual(liesWahl({ quality: 'eigene', own }), { quality: 'auto', own: null });
  assert.deepEqual(liesWahl({ quality: 'eigene', own: { ...scharf, fremd: 1 } }), { quality: 'eigene', own: scharf });
});
/** Bildpunkte je CSS-Pixel auf einem Bildschirm dieser Dichte */
const dichte = (dpr: number) => ({ pixel }: Own): number => Math.min(dpr, { niedrig: 1, mittel: 1.25, hoch: 2, voll: Infinity }[pixel]);
test('Eine Reihe ändern ergibt „Eigene“, und sieht es aus wie eine Stufe, wieder diese', () => {
  const zwei = dichte(2);
  assert.deepEqual(ändere(gleich('niedrig'), 'pixel', 'voll', zwei), { quality: 'eigene', own: scharf });
  assert.deepEqual(ändere(scharf, 'pixel', 'niedrig', zwei), { quality: 'niedrig' });
  assert.deepEqual(ändere({ ...gleich('mittel'), parts: 'niedrig' }, 'parts', 'hoch', zwei), { quality: 'mittel' });
  assert.deepEqual(ändere({ ...gleich('hoch'), pixel: 'niedrig' }, 'pixel', 'voll', dichte(1.5)), { quality: 'hoch' });
  assert.equal(ändere({ ...gleich('hoch'), pixel: 'niedrig' }, 'pixel', 'voll', dichte(3)).quality, 'eigene');
});
test('Jede Stufe zeichnet mindestens so fein wie die darunter, und niedrig bleibt sparsam', () => {
  const engine = Object.create(Engine.prototype) as Engine, vorher = globalThis.window;
  try {
    for (const [innerWidth, innerHeight, devicePixelRatio] of [[440, 752, 3], [1493, 793, 1.875], [1440, 900, 2], [3840, 2160, 1], [360, 640, 1], [448, 998, 3], [412, 800, 1.5]] as const) {
      globalThis.window = { innerWidth, innerHeight, devicePixelRatio } as unknown as typeof window;
      const [n, m, h, v] = (['niedrig', 'mittel', 'hoch', 'voll'] as const).map((pixel) => engine.ratio({ ...gleich('hoch'), pixel })) as [number, number, number, number];
      assert.ok(n <= 1 && n <= m && m <= h && h <= v && v <= devicePixelRatio, `${innerWidth}: ${n} ${m} ${h} ${v}`);
      if (innerWidth === 440) assert.ok(m > 1.7 && h === 2);
      // Mehr Punkte nur, wo sie Proben ersetzen
      assert.ok(m <= 1.25 || m >= 1.6, `${innerWidth}: mittel ${m}`);
    }
  } finally {
    globalThis.window = vorher;
  }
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
