import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { druck } from '../src/view/signs.ts';

// Ein Bogen trägt nur zwei Zahlen je Punkt. Daraus muss der Shader in `gedruckt` Grund, Schrift und Rahmen genau treffen, hell auf dunkel wie dunkel auf hell.
test('Jede Tafel behält ihre drei Farben', () => {
  for (const o of [{}, { bg: '#f1e7cf', fg: '#2a2118' }, { bg: '#1d2622', fg: '#f4efe0', border: '#8a5a34' }, { bg: '#f1e7cf', fg: '#2a2118', border: '#a33a2e' }, { bg: '#c8302a', fg: '#f6e3a8', border: '' }]) {
    const farbe: number[] = [], gemalt = druck(o, farbe);
    assert.equal(farbe.length, 54, 'neun Zahlen für jede der sechs Ecken');
    const lies = (punkt: string): string => {
      const { r, g } = new THREE.Color(punkt), [schwarz, weiss, rand] = [0, 3, 6].map((i) => new THREE.Color(farbe[i], farbe[i + 1], farbe[i + 2])) as [THREE.Color, THREE.Color, THREE.Color];
      return `#${schwarz.lerp(weiss, r).lerp(rand, Math.abs(g - r)).getHexString()}`;
    };
    assert.equal(lies(gemalt.bg), o.bg ?? '#2b4a3a');
    assert.equal(lies(gemalt.fg), o.fg ?? '#f3e6c4');
    if (o.border === '') assert.equal(gemalt.border, '');
    else assert.equal(lies(gemalt.border), o.border ?? o.fg ?? '#f3e6c4');
  }
});

// Durchsucht den Quelltext: So sind auch Texte erfasst, die erst im Lauf auf eine Tafel kommen, und ihre Übersetzungen. `ui` malt nicht auf Bögen.
// Die Richtungspfeile ◀ ▶ gibt es auch als Emoji, und das iPhone nimmt das von selbst. U+FE0E dahinter verlangt die Schrift.
test('Auf keiner Tafel steht ein farbiges Zeichen', () => {
  const src = new URL('../src/', import.meta.url), bunt = /[◀▶](?!\\uFE0E)|(?![◀▶])[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u20E3]|\\u\{1F[0-9A-F]{3}\}/iu, funde: string[] = [];
  for (const datei of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!datei.endsWith('.ts') || datei.startsWith('ui/')) continue;
    readFileSync(new URL(datei, src), 'utf8').split('\n').forEach((zeile, i) => { if (bunt.test(zeile)) funde.push(`src/${datei}:${i + 1} ${zeile.trim().slice(0, 80)}`); });
  }
  assert.deepEqual(funde, [], 'Auf den Bögen ginge die Farbe verloren. Eine Tafel mit farbigem Zeichen braucht ein eigenes Netz (`sign()`).');
});
