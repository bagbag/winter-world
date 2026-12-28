// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { WELT } from '../src/film.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard, viewOf } from '../src/view/camera/film-guard.ts';
import { REGIONS } from '../src/world/table/regions.ts';
import { DT, reel, studio, um } from './film-welt.ts';

/** Höchste Neigung eines Bildes, in Grad. Steiler sieht man nur Dächer und Mützen. */
const STEIL = 28;
/** Hier liegt, was man sehen soll, flach auf dem Boden oder hinter einer Mauerkrone. Der Schlitten fliegt, unter ihm soll die Stadt liegen. */
const DARF: Readonly<Record<string, number>> = { klub: 52, 'see-tief': 36, 'vorlaeufig-stift': 34, schlitten: 31 };
const neigung = (pos: THREE.Vector3, look: THREE.Vector3): number => THREE.MathUtils.radToDeg(viewOf(pos, look).pitch);

test('Rundgang: erst die ganze Welt, dann alle neun Gegenden in weniger als fünf Minuten, Herr Eilig höchstens einmal', () => {
  const { w, film, cam, step } = studio(4), shots: string[] = [], wo = new Set<string>();
  um(w, 15.5);
  film.cut(w, { rundgang: true });
  assert.equal(film.shot, WELT);
  let t = 0;
  for (; t < 300 && wo.size < REGIONS.length; t += DT) {
    const { look } = step(), { id } = film.shot;
    if (shots.at(-1) !== id) shots.push(id);
    if (film.shot !== WELT && !film.flying) wo.add(film.at);
    if (!film.flying && !DARF[id]) assert.ok(neigung(cam.position, look) < STEIL, `${id} schaut mit ${neigung(cam.position, look).toFixed(0)}° von oben`);
  }
  assert.equal(wo.size, REGIONS.length, `nach ${t.toFixed(0)} s nur ${[...wo].join(', ')}`);
  assert.ok(shots.filter((s) => s.startsWith('eilig')).length <= 1, shots.join(', '));
  // Zwischen zwei Fernbildern liegt etwas Nahes.
  const fern = new Set(Object.values(reel).flat().filter((s) => s.auftakt).map((s) => s.id));
  assert.ok(shots.every((s, i) => i < 2 || !fern.has(s) || !fern.has(shots[i - 1]!)), shots.join(', '));
});

test('Rundgang: In jeder Gegend gibt es zu jeder Stunde etwas aus der Nähe zu sehen', () => {
  const w = new World();
  for (let h = 0; h < 24; h += 2) {
    w.hour = h;
    w.step(DT);
    for (const [k, list] of Object.entries(reel)) assert.ok(list.some((s) => !s.auftakt && s.want(w) > 0), `${k} um ${h} Uhr`);
  }
});

test('Auch wer einem Hindernis ausweicht, schaut nicht von oben herab', () => {
  const w = new World(), guard = new FilmGuard(citySetting(new Shown(w))), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), pos = new THREE.Vector3(), look = new THREE.Vector3();
  um(w, 12);
  for (const s of Object.values(reel).flat()) for (const u of [0, 0.5, 1]) {
    s.frame(u, w, pos, look);
    guard.apply(pos, look, cam, 0, true, !!(s.free || s.auftakt));
    const n = neigung(pos, look);
    assert.ok(n < (DARF[s.id] ?? STEIL), `${s.id} schaut mit ${n.toFixed(0)}° von oben`);
  }
});
