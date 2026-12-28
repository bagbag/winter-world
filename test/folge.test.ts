import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { FolgeState } from '../src/contract.ts';
import { Erzähler, stumm } from '../src/folge/erzaehler.ts';
import type { Folge, Kapitel } from '../src/folge/typen.ts';
import { Shown } from '../src/shown.ts';
import { snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';

/** Kurze Kapitel ohne Handlung: Hier geht es nur um den Erzähler. */
const kapitel = (id: string): Kapitel => ({
  id, titel: id, bild: 'schuh', einstieg: null, lage: (w) => void (w.hour = 9), vorlauf: 1,
  einstellungen: [1, 2].map((n) => ({ id: `${id}.${n}`, dauer: 2, text: null, blick: { frame: (_, __, p, l) => { p.set(0, 5, 20); l.set(0, 1, 0); } } })),
});
const probe: Folge = { id: 'probe', titel: 'Probe', kapitel: [kapitel('1'), kapitel('2')] };

test('Kapitel folgen aufeinander, dazwischen bleibt es dunkel, am Ende steht das Schlussbild', () => {
  const shown = new Shown(new World()), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 500), gesehen: string[] = [], bilder: string[] = [];
  let art: FolgeState = 'lädt', vorher = 1;
  const e = new Erzähler(probe, shown, { art: (_, s) => (art = s), kapitel: () => {}, text: () => {}, gesehen: (k) => gesehen.push(k), ende: () => {} }, { ...stumm, einstellung: (id) => bilder.push(id) });
  e.springe('1');
  let veil = 0;
  for (let i = 0; i < 900 && (art as FolgeState) !== 'schluss'; i++) {
    shown.advance(e.steht ? 0 : 1 / 30);
    ({ veil } = e.update(1 / 30, cam));
    if (bilder.length) assert.ok(Math.abs(veil - vorher) < 0.25, `Die Blende springt von ${vorher.toFixed(2)} auf ${veil.toFixed(2)} bei ${bilder.at(-1)}`);
    vorher = veil;
  }
  assert.deepEqual(bilder, ['1.1', '1.2', '2.1', '2.2']);
  assert.deepEqual(gesehen, ['1', '2']);
  assert.equal(veil, 0, 'Das letzte Bild bleibt sichtbar');
});

test('Anhalten, Springen, Gehen: Die eigene Welt bleibt, wie sie war', () => {
  const own = new World(), shown = new Shown(own), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 500), arten: FolgeState[] = [], ton: string[] = [], enden: boolean[] = [];
  for (let i = 0; i < 60; i++) own.step(1 / 30);
  const vorher = JSON.stringify([{ ...snapshot(own), at: 0 }, own.time, own.people.list.map((p) => [p.x, p.z, p.note])]);
  const e = new Erzähler(probe, shown, { art: (_, s) => arten.push(s), kapitel: () => {}, text: () => {}, gesehen: () => {}, ende: (b) => enden.push(b) }, {
    einstellung: (id) => ton.push(id), blende: () => {}, halt: (an) => ton.push(an ? 'halt' : 'weiter'), ende: () => ton.push('ende'),
  });
  const lauf = (sek: number, bis = () => false) => {
    for (let i = 0; i < sek * 20 && e.läuft && !bis(); i++) {
      shown.advance(e.steht ? 0 : 1 / 20);
      if (e.läuft) e.update(1 / 20, cam);
    }
  };
  e.springe('1');
  lauf(20, () => ton.includes('1.1'));
  assert.notEqual(shown.world, own);
  lauf(1);
  const { time } = shown.world;
  e.halt(true);
  lauf(3);
  assert.equal(shown.world.time, time, 'Im Halt steht die Filmwelt');
  e.halt(false);
  lauf(1);
  assert.ok(shown.world.time > time);
  const alt = shown.world;
  e.halt(true);
  e.springe('1');
  lauf(20, () => ton.filter((q) => q === '1.1').length > 1);
  assert.notEqual(shown.world, alt, '„Noch einmal“ beginnt in einer frischen Welt');
  assert.deepEqual(ton, ['1.1', 'halt', 'weiter', 'halt', 'weiter', 'ende', '1.1']);
  e.beende(true);
  lauf(3);
  assert.equal(shown.world, own);
  assert.deepEqual(enden, [true]);
  assert.deepEqual([...new Set(arten)], ['einstieg', 'läuft', 'hält']);
  assert.equal(JSON.stringify([{ ...snapshot(own), at: 0 }, own.time, own.people.list.map((p) => [p.x, p.z, p.note])]), vorher);
});
