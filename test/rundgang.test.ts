// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { WELT } from '../src/film.ts';
import { Shown } from '../src/shown.ts';
import { Events } from '../src/sim/events.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard, viewOf } from '../src/view/camera/film-guard.ts';
import { Sight } from '../src/view/camera/sight.ts';
import { REGIONS, type RegionKey } from '../src/world/table/regions.ts';
import { DT, reel, studio, um } from './film-welt.ts';

/** Höchste Neigung eines Bildes, in Grad. Steiler sieht man nur Dächer und Mützen. */
const STEIL = 28;
/** Hier liegt, was man sehen soll, flach auf dem Boden oder hinter einer Mauerkrone. Der Schlitten fliegt, unter ihm soll die Stadt liegen. */
const DARF: Readonly<Record<string, number>> = { klub: 52, 'see-tief': 36, 'vorlaeufig-stift': 34, schlitten: 31 };
const neigung = (pos: THREE.Vector3, look: THREE.Vector3): number => THREE.MathUtils.radToDeg(viewOf(pos, look).pitch);

/** So viele Stellen darf ein einzelnes Bild auf Enge prüfen, sonst stockt es auf dem Handy. */
const HÖCHSTENS = 2500;
let geprüft = 0;
const { crowded } = Sight.prototype;
Sight.prototype.crowded = function (...a) {
  geprüft++;
  return crowded.apply(this, a);
};

/** Fliegt eine Weile und nennt die Gegenden in ihrer Reihenfolge. Prüft in jedem Bild, dass nichts springt, dunkel wird, rast oder von oben schaut. */
function rundgang(saat: number, stunde: number, dauer: number): { orte: RegionKey[]; bilder: string[]; alle: number } {
  const { w, film, cam, step } = studio(saat), war = new THREE.Vector3(), hin = new THREE.Vector3(), hinWar = new THREE.Vector3(), orte: RegionKey[] = [], bilder: string[] = [], kurz: string[] = [];
  um(w, stunde);
  film.cut(w);
  assert.ok(film.shot.erste, `Saat ${saat} beginnt mit ${film.shot.id}`);
  let alle = Infinity, seit = NaN;
  for (let t = 0; t < dauer; t += DT) {
    geprüft = 0;
    const { look } = step(), id = film.flying ? 'Flug' : film.shot.id, wo = `Saat ${saat} nach ${t.toFixed(1)} s, ${id}`, abstand = Math.max(3, cam.position.distanceTo(look));
    if (t > 0) assert.ok(geprüft < HÖCHSTENS, `${wo}: prüft ${geprüft} Stellen in einem Bild`);
    if (!film.flying) seit = Number.isNaN(seit) ? t : seit;
    else if (!Number.isNaN(seit)) {
      if (seit) kurz.push(...(t - seit < 6.9 ? [`${wo}: nach ${(t - seit).toFixed(1)} s`] : []));
      seit = NaN;
    }
    cam.getWorldDirection(hin);
    if (t > 0) {
      assert.ok(cam.position.distanceTo(war) / DT / abstand < 0.75, `${wo}: Schnitt oder zu schnell`);
      assert.ok(THREE.MathUtils.radToDeg(hin.angleTo(hinWar)) / DT < 35, `${wo}: Der Blick reißt herum`);
    }
    if (t > 1) assert.equal(film.veil, 0, `${wo}: dunkel`);
    assert.ok(neigung(cam.position, look) < (film.flying ? 37 : (DARF[id] ?? STEIL)), `${wo}: schaut mit ${neigung(cam.position, look).toFixed(0)}° von oben`);
    war.copy(cam.position);
    hinWar.copy(hin);
    if (film.flying || film.shot === WELT) continue;
    if (orte.at(-1) !== film.at) orte.push(film.at);
    if (bilder.at(-1) !== id) bilder.push(id);
    if (alle === Infinity && new Set(orte).size === REGIONS.length) alle = t;
  }
  // Nur wem etwas vor die Kamera gerät, der geht früher.
  assert.ok(kurz.length <= 1, `bleibt zu kurz: ${kurz.join('; ')}`);
  return { orte, bilder, alle };
}

test('Rundgang: ohne Schnitt durch alle neun Gegenden, jedes Mal anders, und nichts kommt bald wieder', () => {
  const runden = [[7919, 9], [15838, 14], [23757, 20]].map(([saat, stunde]) => rundgang(saat!, stunde!, 420));
  for (const { orte, bilder, alle } of runden) {
    assert.ok(alle < 420, `nur ${[...new Set(orte)].join(', ')}`);
    // Nur für Seltenes darf er früher in eine Gegend zurück.
    const oft = orte.filter((k, i) => orte.slice(Math.max(0, i - 3), i).includes(k));
    assert.ok(oft.length <= 3, orte.join(', '));
    assert.ok(new Set(bilder).size >= bilder.length - 1, bilder.join(', '));
    assert.ok(bilder.filter((s) => s === 'eilig').length <= 1, bilder.join(', '));
  }
  assert.equal(new Set(runden.map((r) => r.orte.slice(0, 5).join())).size, runden.length, 'immer dieselbe Reihenfolge');
});

test('Rundgang: hebt dort ab, wo die Kamera steht, und bleibt in einer gewählten Gegend länger', () => {
  const { w, film, cam, step } = studio(3), look = new THREE.Vector3(-240, 4, 10), da = new THREE.Vector3(-220, 40, 90);
  um(w, 12);
  cam.position.copy(da);
  film.heb(cam, look, 'streichholzwald');
  const bilder = new Set<string>();
  for (let t = 0; t < 90; t += DT) {
    step();
    if (t < 0.3) assert.ok(cam.position.distanceTo(da) < 1, 'springt beim Start');
    assert.equal(film.veil, 0);
    if (t > 25 && !film.flying) bilder.add(film.shot.id);
    assert.equal(film.at, 'streichholzwald');
  }
  assert.ok(bilder.size >= 2, [...bilder].join(', '));
});

test('Rundgang: Für Seltenes fliegt er los, wenn es noch lange genug dauert, sonst lässt er es aus', () => {
  const { w, film, step } = studio(5), da = (id: string) => film.shot.id === id && !film.flying;
  um(w, 12);
  film.cut(w);
  for (let t = 0; t < 5; t += DT) step();
  w.events.trigger('katze');
  let t = 0;
  for (; t < 50 && !da('katze'); t += DT) step();
  assert.ok(da('katze') && w.events.t.katze! > 0, 'die Katze ist noch da');
  // Zum Schluss eines Feuerwerks lohnt der Weg nicht mehr.
  const { w: x, film: g, step: los } = studio(6);
  um(x, 22);
  g.cut(x);
  for (let t = 0; t < 5; t += DT) los();
  x.events.t.feuerwerk = Events.duration('feuerwerk') - 12;
  for (let t = 0; t < 20; t += DT) {
    los();
    assert.notEqual(g.shot.id, 'feuerwerk');
    assert.equal(g.veil, 0);
  }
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

test('Weniger Bewegung: Beim Schlitten steht die Kamera still, bis er abgehoben hat', () => {
  const { w, film, cam, step } = studio(1), santa = w.weihnachtsmann, da = new THREE.Vector3();
  film.still = true;
  um(w, 18.5);
  film.cut(w);
  w.events.trigger('schlitten');
  let bis = 0;
  for (let t = 0; t < 60; t += DT) {
    step();
    assert.notEqual(film.shot.id, 'schlitten');
    if (film.shot.id !== 'schlitten-still') continue;
    if (bis) assert.ok(cam.position.distanceTo(da) < 0.01, 'bewegt sich');
    da.copy(cam.position);
    bis = santa.t;
  }
  assert.ok(bis > santa.fahrt!.laden.bis + 2, `endet bei ${bis.toFixed(1)} s`);
});
