import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stelle, type Texte } from '../src/sprache/index.ts';
import { naehte } from '../src/regions/naehte/alle.ts';
import { measure, regions } from './aufbau.ts';

test('Alles lässt sich auch auf Englisch bauen', async () => {
  // Die Alphabete sind klein. Ein fehlendes Zeichen fiele sonst erst beim Heranfahren auf.
  const tool = (await import(new URL('../tools/sprache.mjs', import.meta.url).href)) as { wörterbücher(): Promise<readonly { texte: Texte }[]>; vereint(b: readonly { texte: Texte }[]): Texte };
  stelle('en', tool.vereint(await tool.wörterbücher()));
  for (const [id, scene] of [...regions].flatMap(([key, r]) => [[key, r] as const, ...Object.entries(r.districts)]).concat(naehte.map((n) => [n.id, n.scene] as const))) assert.doesNotThrow(() => measure(id, scene, 0), id);
});
