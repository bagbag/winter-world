// Rechenzeit: 25 s
import './nur-stadt.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';
import { RAD } from '../src/sim/wunsch.ts';
import { prüfeNeustart } from './paketreise.ts';

/** Nachmittags liegen Halle und Zug voller Päckchen, die bis zur nächsten Runde warten. */
const voll = (w: World): void => {
  const l = w.parcels.list, muster = l[0]!, runde = w.parcels.round + 1, n = { halle: 20, waggon: 12 } as const;
  w.parcels.list = l.filter((p) => p.state !== 'halle' && p.state !== 'waggon');
  let id = 100_000;
  for (const state of ['halle', 'waggon'] as const) for (let slot = 0; slot < n[state]; slot++) w.parcels.list.push({ ...muster, id: id++, state, slot, carrier: 1, t: 1, from: null, round: runde });
};

test('Päckchen sein kommt an, auch wenn Halle und Zug bis morgen voll sind', () => {
  prüfeNeustart(15.03, [], voll);
});

test('Päckchen sein kommt früh um sechs und mittags an', () => {
  prüfeNeustart(6, []);
  prüfeNeustart(13.3, []);
});

test('Ein Geschenk vom Wunschrad kommt auch dann an, ohne dass jemand mitgeht', () => {
  const w = new World(), { wunsch } = w.workshop;
  w.hour = 13;
  for (let i = 0; i < 90; i++) w.step(1 / 30);
  voll(w);
  fassAn(w, RAD, { x: 0, y: 0, z: 0 }, griffe.get(RAD)!);
  for (let i = 0; i < 30 * 900 && !wunsch.daheim; i++) w.step(1 / 30);
  assert.ok(wunsch.daheim);
});
