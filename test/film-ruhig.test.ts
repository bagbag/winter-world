// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { baustand } from '../src/regions/vorlaeufig/bauplaetze/baustand.ts';
import { HAEUSER } from '../src/regions/vorlaeufig/bauplaetze/lage.ts';
import { play, reel, studio, um } from './film-welt.ts';

test('Film mit reduzierter Bewegung: kein Flug, Ortswechsel nur bei geschlossener Blende', () => {
  const wish = new THREE.Vector3(), was = new THREE.Vector3(), look = new THREE.Vector3();
  let calm = 0, moved = -Infinity;
  const seen = play(4, true, ({ film, w, cam, from, t }) => {
    assert.ok(!film.flying);
    film.shot.frame(0.5, w, wish, look);
    // Einstellungen, die einem Zug oder jemandem folgen, dürfen mit. Alle anderen stehen.
    if (wish.distanceTo(was) > 1e-6) moved = t;
    was.copy(wish);
    if (film.veil > 0.95 || t - moved < 3) return;
    calm++;
    assert.ok(cam.position.distanceTo(from) < 0.02, `${film.shot.id} bewegt sich um ${cam.position.distanceTo(from).toFixed(3)}`);
  });
  assert.ok(calm > 1000, `nur ${calm} ruhige Bilder geprüft`);
  assert.ok(new Set(seen).size >= 2);
});

test('Wer mitten im Flug auf weniger Bewegung stellt, landet nach einer Abblende', () => {
  const { w, film, step } = studio(11);
  um(w, 9);
  film.cut(w);
  for (let i = 0; i < 20 * 300 && !film.flying; i++) step();
  assert.ok(film.flying);
  for (let i = 0; i < 40; i++) step();
  film.still = true;
  for (let i = 0; i < 25; i++) step();
  assert.equal(film.flying, false);
});

test('Bleistiftallee: Auch bei stehendem Bild zeigt der Film das Haus, an dem gebaut wird', () => {
  const { w, film, step } = studio(2), bau = reel.vorlaeufig!.find((s) => s.id === 'vorlaeufig-bau')!;
  film.still = true;
  for (let i = 0; i < 6600 * 2 && bau.want(w) <= 0; i++) w.step(0.1);
  film.cut(w, { shot: bau.id });
  const { look } = step(), haus = HAEUSER[baustand(w.day, w.hour).hier]!;
  assert.ok(Math.hypot(look.x - haus.x, look.z - haus.z) < 4, `Blick auf ${look.toArray().map(Math.round)}, gebaut wird bei ${haus.x}, ${haus.z}`);
});
