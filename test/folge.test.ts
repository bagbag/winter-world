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
  id, titel: id, bild: 'schuh', einstieg: null, lage: (w) => void (w.hour = 9), vorlauf: 1, aufstellung: () => {},
  einstellungen: [1, 2].map((n) => ({ id: `${id}.${n}`, dauer: 2, text: null, blick: { frame: (_, __, p, l) => { p.set(0, 5, 20); l.set(0, 1, 0); } } })),
});
const probe: Folge = { id: 'probe', titel: 'Probe', bild: 'schuh', kapitel: [kapitel('1'), kapitel('2')] };
/** Dieselben kurzen Kennungen in einer anderen Folge, mit Fernrohrblick und lauter Blenden */
const zweite: Folge = { ...probe, id: 'zweite', kapitel: [{ ...kapitel('1'), blendet: true, einstellungen: kapitel('1').einstellungen.map((e) => ({ ...e, blick: { ...e.blick, fov: [5, 7] as const } })) }] };

test('Kapitel folgen aufeinander, dazwischen bleibt es dunkel, am Ende steht das Schlussbild', () => {
  const shown = new Shown(new World()), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 500), gesehen: string[] = [], bilder: string[] = [];
  let art: FolgeState = 'lädt', vorher = 1;
  const e = new Erzähler([probe, zweite], shown, { art: (_, s) => (art = s), kapitel: () => {}, text: () => {}, gesehen: (k) => gesehen.push(k), ende: () => {} }, { ...stumm, einstellung: (id) => bilder.push(id) });
  e.springe('probe/1');
  let veil = 0;
  for (let i = 0; i < 900 && (art as FolgeState) !== 'schluss'; i++) {
    shown.advance(e.steht ? 0 : 1 / 30);
    ({ veil } = e.update(1 / 30, cam));
    if (bilder.length) assert.ok(Math.abs(veil - vorher) < 0.25, `Die Blende springt von ${vorher.toFixed(2)} auf ${veil.toFixed(2)} bei ${bilder.at(-1)}`);
    vorher = veil;
  }
  assert.deepEqual(bilder, ['probe/1.1', 'probe/1.2', 'probe/2.1', 'probe/2.2']);
  assert.deepEqual(gesehen, ['probe/1', 'probe/2']);
  assert.equal(veil, 0, 'Das letzte Bild bleibt sichtbar');
  assert.ok(e.steht, 'und steht still');
});

test('Zwei Folgen mit denselben Nummern: Jede spielt ihre eigene, und nach der einen beginnt nicht die andere', () => {
  const shown = new Shown(new World()), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 500), gesehen: string[] = [], bilder: string[] = [];
  let art: FolgeState = 'lädt', dunkel = 0, offen = false;
  const e = new Erzähler([probe, zweite], shown, { art: (_, s) => (art = s), kapitel: () => {}, text: () => {}, gesehen: (k) => gesehen.push(k), ende: () => {} }, { ...stumm, einstellung: (id) => bilder.push(id) });
  assert.deepEqual(e.auswahl.map((f) => [f.id, f.chapters.map((c) => c.id)]), [['probe', ['probe/1', 'probe/2']], ['zweite', ['zweite/1']]]);
  e.springe('zweite/1');
  for (let i = 0; i < 900 && (art as FolgeState) !== 'schluss'; i++) {
    shown.advance(e.steht ? 0 : 1 / 30);
    const { veil, fov } = e.update(1 / 30, cam);
    if (!bilder.length) continue;
    assert.equal(fov, 5);
    // Erst wenn das erste Bild offen war, zählt das Dunkel vor dem zweiten.
    offen ||= veil === 0;
    if (offen && bilder.length === 1) dunkel = Math.max(dunkel, veil);
  }
  assert.deepEqual(bilder, ['zweite/1.1', 'zweite/1.2']);
  assert.deepEqual(gesehen, ['zweite/1']);
  assert.ok(dunkel > 0.5, 'Statt des Schnitts kommt eine Blende');
});

test('Anhalten, Springen, Gehen: Die eigene Welt bleibt, wie sie war', () => {
  const own = new World(), shown = new Shown(own), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 500), arten: FolgeState[] = [], ton: string[] = [], enden: boolean[] = [];
  for (let i = 0; i < 60; i++) own.step(1 / 30);
  const vorher = JSON.stringify([{ ...snapshot(own), at: 0 }, own.time, own.people.list.map((p) => [p.x, p.z, p.note])]);
  const e = new Erzähler([probe, zweite], shown, { art: (_, s) => arten.push(s), kapitel: () => {}, text: () => {}, gesehen: () => {}, ende: (b) => enden.push(b) }, {
    einstellung: (id) => ton.push(id), blende: () => {}, halt: (an) => ton.push(an ? 'halt' : 'weiter'), ende: () => ton.push('ende'),
  });
  const lauf = (sek: number, bis = () => false) => {
    for (let i = 0; i < sek * 20 && e.läuft && !bis(); i++) {
      shown.advance(e.steht ? 0 : 1 / 20);
      if (e.läuft) e.update(1 / 20, cam);
    }
  };
  e.springe('probe/1');
  lauf(20, () => ton.includes('probe/1.1'));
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
  e.springe('probe/1');
  lauf(20, () => ton.filter((q) => q === 'probe/1.1').length > 1);
  assert.notEqual(shown.world, alt, '„Noch einmal“ beginnt in einer frischen Welt');
  assert.deepEqual(ton, ['probe/1.1', 'halt', 'weiter', 'halt', 'weiter', 'ende', 'probe/1.1']);
  e.beende(true);
  lauf(3);
  assert.equal(shown.world, own);
  assert.deepEqual(enden, [true]);
  assert.deepEqual([...new Set(arten)], ['einstieg', 'läuft', 'hält']);
  assert.equal(JSON.stringify([{ ...snapshot(own), at: 0 }, own.time, own.people.list.map((p) => [p.x, p.z, p.note])]), vorher);
});
