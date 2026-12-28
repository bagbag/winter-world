// Rechenzeit: 25 s
import './nur-stadt.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { RAD } from '../src/sim/wunsch.ts';
import type { Parcel } from '../src/sim/parcels.ts';
import { prüfeNeustart } from './paketreise.ts';

test('Päckchen sein kommt auch nach mehreren Abbrüchen an, in der Fabrik, auf dem Band und im Zug', () => {
  prüfeNeustart(9, ['werk', 'werk', 'band', 'waggon']);
});

test('Päckchen sein kommt an, wenn man dreimal gleich zu Anfang abbricht', () => {
  prüfeNeustart(9, ['werk', 'werk', 'werk']);
});

test('Ein Geschenk vom Wunschrad behält seinen Stern und kommt neben „Päckchen sein“ trotzdem an', () => {
  let mein: Parcel | null = null;
  const w = prüfeNeustart(12, ['werk'], (v) => {
    fassAn(v, RAD, { x: 0, y: 0, z: 0 }, griffe.get(RAD)!);
    for (let i = 0; i < 30 * 15; i++) v.step(1 / 30);
    mein = v.workshop.wunsch.gift;
  }), { wunsch } = w.workshop;
  assert.ok(mein);
  assert.equal(wunsch.gift, mein);
  for (let i = 0; i < 30 * 900 && wunsch.gift; i++) w.step(1 / 30);
  assert.equal(wunsch.daheim?.house, (mein as Parcel).house);
});
