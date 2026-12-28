// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Flaechen, liste, type Teil } from './flaechen.ts';
import { häuser, land, ort, orte } from './flaechen-welt.ts';

const { heightAt } = await import('../src/world/layout.ts');

test('Umland, Häuser und Gleise: keine zwei Flächen am selben Platz, auch nicht zur Stadt', () => {
  const stadt = new Set<Teil>(), teile = orte.flatMap((id) => {
    const t = ort(id);
    if (id.startsWith('stadt')) for (const x of t) stadt.add(x);
    return t;
  });
  const f = new Flaechen([...teile, ...häuser(), ...land()], heightAt);
  // Paare innerhalb der Stadt prüft flaechen-stadt.test.ts.
  assert.equal(liste([...f.suche((a, b) => !(stadt.has(a) && stadt.has(b))), ...f.boden().filter((x) => !stadt.has(x.a))]), '');
});
