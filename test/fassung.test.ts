import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { fassbar, gilt, umstellen, vorab } from '../src/view/fassung.ts';

const an = (m: THREE.Material): string => ['leicht', 'drinnen'].filter((s) => m.defines && s.toUpperCase() in m.defines).join();

test('Ein Material wechselt nur, worauf es hört, und Vorbereiten lässt das Bild in Ruhe', () => {
  const alles = fassbar(new THREE.ShaderMaterial(), 'leicht', 'drinnen'), wasser = fassbar(new THREE.ShaderMaterial(), 'leicht');
  assert.equal(an(alles), '', 'voll bleibt der Schlüssel des Programms wie ohne Schalter');
  let mittendrin = '';
  vorab([alles], new Set(['leicht', 'drinnen']), () => (mittendrin = an(alles)));
  assert.deepEqual([mittendrin, an(alles), gilt('leicht')], ['leicht,drinnen', '', false]);
  const { version } = alles;
  vorab([alles], new Set(['leicht']), () => {});
  assert.ok(alles.version > version, 'sonst zeichnete three.js mit dem vorbereiteten Programm weiter');
  umstellen(new Set(['leicht', 'drinnen']));
  assert.deepEqual([an(alles), an(wasser), an(fassbar(new THREE.ShaderMaterial(), 'leicht'))], ['leicht,drinnen', 'leicht', 'leicht']);
  umstellen(new Set());
  assert.deepEqual([an(alles), an(wasser)], ['', '']);
});

test('Gelände ohne Schnitte bleibt in jeder Fassung ohne discard, ohne eigenen Boden hat es nur in der einfachen einen eigenen Shader', () => {
  const heil = fassbar(new THREE.ShaderMaterial(), 'leicht', 'heil', 'stadt');
  umstellen(new Set(['leicht']));
  assert.deepEqual(Object.keys(heil.defines), ['LEICHT', 'HEIL', 'STADT']);
  umstellen(new Set());
  assert.deepEqual(Object.keys(heil.defines), ['HEIL']);
  // Hin und zurück: dieselbe Reihenfolge, sonst gälte es als anderer Shader.
  umstellen(new Set(['leicht']));
  assert.deepEqual(Object.keys(heil.defines), ['LEICHT', 'HEIL', 'STADT']);
  umstellen(new Set());
});

test('Scheitert das Vorbereiten, steht das Material wieder wie zuvor', () => {
  const m = fassbar(new THREE.ShaderMaterial(), 'leicht');
  assert.throws(() => vorab([m], new Set(['leicht']), () => { throw new Error('Grafik'); }));
  assert.equal(an(m), '');
});
