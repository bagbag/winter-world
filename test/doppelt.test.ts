import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { parseSync } from 'vite';

type Knoten = { readonly type: string; readonly start: number; readonly end: number; readonly [k: string]: unknown };
const istKnoten = (v: unknown): v is Knoten => typeof (v as Knoten | null)?.type === 'string';

/** Weder tsc noch Vite melden das: Ein zweites `case` mit demselben Namen kommt nie dran, und eine Haltung sieht plötzlich anders aus. */
test('kein Name steht doppelt in einem switch oder in einer Auswahl von Typen', () => {
  const src = new URL('../src/', import.meta.url), doppelt: string[] = [];
  let geprüft = 0;
  for (const datei of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!datei.endsWith('.ts')) continue;
    const text = readFileSync(new URL(datei, src), 'utf8');
    const schau = (k: Knoten): void => {
      const namen = k.type === 'SwitchStatement' ? (k.cases as Knoten[]).map((c) => c.test) : k.type === 'TSUnionType' ? k.types as Knoten[] : [], da = new Set<string>();
      for (const n of namen) if (istKnoten(n)) {
        const name = text.slice(n.start, n.end);
        if (da.has(name)) doppelt.push(`${datei}:${text.slice(0, n.start).split('\n').length} ${name}`);
        da.add(name);
        geprüft++;
      }
      for (const v of Object.values(k).flat()) if (istKnoten(v)) schau(v);
    };
    schau(parseSync(datei, text).program as unknown as Knoten);
  }
  assert.ok(geprüft > 1000, `nur ${geprüft} Namen gefunden`);
  assert.deepEqual(doppelt, []);
});
