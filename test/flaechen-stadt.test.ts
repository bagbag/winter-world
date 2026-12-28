// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Flaechen, liste } from './flaechen.ts';
import { ort, orte } from './flaechen-welt.ts';

const { heightAt } = await import('../src/world/layout.ts');

test('Stadt: keine zwei Flächen am selben Platz, auch nicht zwischen zwei Orten', () => {
  const f = new Flaechen(orte.filter((id) => id.startsWith('stadt')).flatMap(ort), heightAt);
  assert.equal(liste([...f.suche(), ...f.boden()]), '');
});
