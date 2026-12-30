// Rechenzeit: 25 s, simuliert und filmt lange
import { andersrum, stellung } from '../src/regions/gipsgebirge/land/griffe.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { WELT } from '../src/film.ts';
import { Shown } from '../src/shown.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { führVor } from '../src/regions/vorfuehren.ts';
import { Events } from '../src/sim/events.ts';
import { fassAn, griff } from '../src/sim/griffe.ts';
import { snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard, viewOf } from '../src/view/camera/film-guard.ts';
import { Sight } from '../src/view/camera/sight.ts';
import type { RegionKey } from '../src/world/table/regions.ts';
import { DT, reel, studio, um } from './film-welt.ts';

/** Höchste Neigung eines Bildes, in Grad. Steiler sieht man nur Dächer und Mützen. */
const STEIL = 28;
/** Hier liegt, was man sehen soll, flach auf dem Boden oder hinter einer Mauerkrone. */
const DARF: Readonly<Record<string, number>> = { klub: 33, 'see-tief': 36, 'vorlaeufig-stift': 34 };
const neigung = (pos: THREE.Vector3, look: THREE.Vector3): number => THREE.MathUtils.radToDeg(viewOf(pos, look).pitch);

/** So viele Stellen darf ein einzelnes Bild auf Enge prüfen, sonst stockt es auf dem Handy. */
const HÖCHSTENS = 2500;
let geprüft = 0;
const { crowded } = Sight.prototype;
Sight.prototype.crowded = function (...a) {
  geprüft++;
  return crowded.apply(this, a);
};

/** Fliegt eine Weile und nennt die Gegenden in ihrer Reihenfolge und den Anteil der Flugzeit. `steht`: Die Uhr steht. Prüft in jedem Bild, dass nichts springt, dunkel wird, rast oder von oben schaut. */
function rundgang(saat: number, stunde: number, dauer: number, steht = false): { orte: RegionKey[]; bilder: string[]; flug: number } {
  const { w, film, cam, step } = studio(saat), war = new THREE.Vector3(), hin = new THREE.Vector3(), hinWar = new THREE.Vector3(), orte: RegionKey[] = [], bilder: string[] = [], kurz: string[] = [];
  um(w, stunde);
  film.cut(w);
  assert.ok(film.shot.erste, `Saat ${saat} beginnt mit ${film.shot.id}`);
  if (steht) w.dayRate = 0;
  let flug = 0, seit = NaN;
  for (let t = 0; t < dauer; t += DT) {
    geprüft = 0;
    const { look } = step(), id = film.flying ? 'Flug' : film.shot.id, wo = `Saat ${saat} nach ${t.toFixed(1)} s, ${id}`, abstand = Math.max(3, cam.position.distanceTo(look));
    if (t > 0) assert.ok(geprüft < HÖCHSTENS, `${wo}: prüft ${geprüft} Stellen in einem Bild`);
    if (film.flying) flug += DT / dauer;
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
  }
  // Nur wem etwas vor die Kamera gerät, der geht früher.
  assert.ok(kurz.length <= 1, `bleibt zu kurz: ${kurz.join('; ')}`);
  return { orte, bilder, flug };
}

test('Rundgang: ohne Schnitt durch viele Gegenden, jedes Mal anders, mehr Schauen als Reisen, und nichts kommt bald wieder', () => {
  const runden = [[7919, 9], [15838, 14], [23757, 20]].map(([saat, stunde]) => rundgang(saat!, stunde!, 420));
  for (const { orte, bilder, flug } of runden) {
    // Alle neun müssen es nicht sein: Wo gerade nichts los ist, fliegt er nicht hin.
    assert.ok(new Set(orte).size >= 5, `nur ${[...new Set(orte)].join(', ')}`);
    assert.ok(flug < 0.52, `${(flug * 100).toFixed(0)} % der Zeit unterwegs: ${bilder.join(', ')}`);
    // Nur für Seltenes darf er früher in eine Gegend zurück.
    const oft = orte.filter((k, i) => orte.slice(Math.max(0, i - 3), i).includes(k));
    assert.ok(oft.length <= 3, orte.join(', '));
    assert.equal(new Set(bilder).size, bilder.length, bilder.join(', '));
  }
  assert.equal(new Set(runden.map((r) => r.orte.slice(0, 5).join())).size, runden.length, 'immer dieselbe Reihenfolge');
});

test('Rundgang: Auch mitten in der Nacht geht ihm nichts aus, und nichts kommt doppelt', () => {
  const { bilder } = rundgang(31, 3, 420, true);
  assert.ok(bilder.length >= 11, bilder.join(', '));
  assert.equal(new Set(bilder).size, bilder.length, bilder.join(', '));
  for (const s of ['ruine', 'pinzette', 'gondel', 'see', 'buch-weide', 'buch-drache', 'wald', 'schneemann', 'meer-hafen', 'gips-kanne', 'wolle-schafe']) assert.ok(!bilder.includes(s), `${s}: nachts nur dunkel`);
});

test('Rundgang: Der Ort antwortet nach der Landung, ohne dass es als Tipp zählt; hinter dem Startbild und bei „Weniger Bewegung“ bleibt er still', () => {
  const maus = 'ding:kantenmaus', schau = (stoppt: (film: ReturnType<typeof studio>['film']) => void) => {
    const { w, film, step } = studio(3);
    // Bei Tag schläft sie, dann weckt sie niemand.
    um(w, 0);
    film.cut(w, { shot: 'meer-maus-wach' });
    const vorher = w.chronicle.entries.length;
    let mal = 0, erste = NaN;
    for (let t = 0; t < 7; t += DT) (stoppt(film), step(), mal = Math.max(mal, griff(w, maus).mal), mal && Number.isNaN(erste) && (erste = t));
    return { mal, erste, neu: w.chronicle.entries.slice(vorher).filter((e) => e.kind === 'griff').length };
  };
  const { mal, erste, neu } = schau(() => {});
  assert.equal(mal, 2, 'kichern, dann niesen');
  assert.ok(erste > 1 && erste < 3, `nach ${erste} s`);
  assert.equal(neu, 0);
  assert.equal(schau((f) => f.verweile()).mal, 0);
  assert.equal(schau((f) => (f.still = true)).mal, 0);
});

test('Vorgeführt wird nur, was in Ruhe ist, und ohne die Wirkung, die nur ein Tipp haben darf: keine Meldung, kein Stromausfall, nichts zum Speichern', () => {
  const zeigt = Object.values(reel).flat().flatMap((s) => (s.zeigt ? [s.zeigt] : []));
  assert.ok(zeigt.length > 20);
  for (const stunde of [3, 12]) for (const [ding, mal = 1] of [...zeigt, ['ding:hauptschalter'] as const]) {
    // Zwei gleiche Welten, in einer wird vorgeführt. Danach steht in beiden dasselbe.
    const [mit, ohne] = [new World(), new World()].map((w) => (um(w, stunde), w)) as [World, World];
    for (let n = 1; n <= mal; n++) {
      if (!griffe.get(ding)!.nein?.(mit)) assert.ok(führVor(mit, ding, n) && !führVor(mit, ding, n), `${ding} um ${stunde} Uhr`);
      for (const w of [mit, ohne]) for (let t = 0; t < 2.4; t += DT) w.step(DT);
    }
    const stand = (w: World) => JSON.stringify([{ ...snapshot(w), at: 0 }, w.power.failed, w.chronicle.entries]);
    assert.equal(stand(mit), stand(ohne), `${ding} um ${stunde} Uhr`);
  }
});

test('Tippt ein Kind, während etwas vorgeführt wird, ist es sein erster Tipp, mit allem, was nur der bewirkt', () => {
  for (const ding of ['ding:fernrohr', 'ding:ladehebel', 'ding:garderobenglocke', 'ding:thermosdeckel'] as const) {
    const w = new World(), g = griffe.get(ding)!;
    let wirkt = 0;
    const tipp = () => fassAn(w, ding, { x: 0, y: 0, z: 0 }, { ...g, tut: () => void wirkt++ });
    assert.ok(führVor(w, ding, 1));
    for (let t = 0; t < 1; t += DT) w.step(DT);
    tipp();
    assert.deepEqual([griff(w, ding).mal, wirkt], [1, 1], ding);
    assert.ok(griff(w, ding).schwung > 0.5, `${ding}: Die Bewegung geht weiter`);
    // Ab jetzt gehört es dem Kind.
    assert.equal(führVor(w, ding, 2), false, ding);
    tipp();
    assert.deepEqual([griff(w, ding).mal, wirkt], [2, 1], ding);
  }
});

test('Wer den Bergschalter mitten in der Vorführung antippt, knipst ihn zurück', () => {
  const w = new World(), stand = () => stellung(griff(w, 'ding:bergschalter').tipps) % 2;
  w.hour = 22;
  assert.ok(führVor(w, 'ding:bergschalter', 1));
  assert.equal(stand(), 1);
  for (let t = 0; t < 1; t += DT) w.step(DT);
  const sagt = fassAn(w, 'ding:bergschalter', { x: 0, y: 0, z: 0 }, griffe.get('ding:bergschalter')!);
  assert.equal(stand(), 0);
  assert.equal(sagt, 'Klack! Und wieder zurück.');
});

test('Der Bergschalter: Jeder Tipp ändert das Licht, egal wie lange der letzte her ist', () => {
  for (const pause of [0.5, 3, 6.8, 7.2, 8, 8.9, 12]) {
    const w = new World(), licht = (): boolean => andersrum(griff(w, 'ding:bergschalter').tipps, w.time, false);
    const tipp = () => fassAn(w, 'ding:bergschalter', { x: 0, y: 99, z: 0 }, griffe.get('ding:bergschalter')!);
    tipp();
    for (let t = 0; t < pause; t += DT) w.step(DT);
    const vorher = licht();
    tipp();
    assert.notEqual(licht(), vorher, `nach ${pause} s`);
  }
});

test('Rundgang: Wer schläft, wird nicht geweckt', () => {
  const w = new World();
  for (const [ding, stunde] of [['ding:kantenmaus', 14], ['ding:hoher-huegel', 23], ['ding:hoher-huegel', 3], ['ding:schafherde', 23], ['ding:frühling', 12]] as const) {
    w.hour = stunde;
    assert.deepEqual(Object.values(reel).flat().filter((s) => s.zeigt?.[0] === ding && s.want(w) > 0).map((s) => s.id), [], `${ding} um ${stunde} Uhr`);
  }
});

test('Rundgang: Den Weihnachtsmann sieht man laden und abheben, dann geht es weiter; in der Luft ruft er niemanden', () => {
  const { w, film, step } = studio(1), santa = w.weihnachtsmann, da = (): boolean => film.shot.id === 'schlitten' && !film.flying;
  um(w, 16);
  film.cut(w);
  for (let t = 0; t < 5; t += DT) step();
  w.events.trigger('schlitten');
  let von = NaN, bis = NaN;
  for (let t = 0; t < 70; t += DT) if ((step(), da())) (von = Number.isNaN(von) ? santa.t : von), (bis = santa.t);
  const { laden } = santa.fahrt!;
  assert.ok(von < laden.bis - 6 && von > laden.bis - 9, `kommt ${(laden.bis - von).toFixed(1)} s vor dem Ende des Ladens`);
  assert.ok(bis > laden.bis + 5.5 && bis < laden.bis + 8.5, `bleibt bis ${(bis - laden.bis).toFixed(1)} s nach dem Abheben`);
  const { w: x, film: g, step: los } = studio(2);
  um(x, 16);
  g.cut(x);
  x.events.trigger('schlitten');
  while (!x.weihnachtsmann.fahrt || x.weihnachtsmann.t < x.weihnachtsmann.fahrt.laden.bis - 5) x.step(DT);
  for (let t = 0; t < 40; t += DT) (los(), assert.notEqual(g.shot.id, 'schlitten'));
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
  // Vom Karussell aus müsste sie sich erst umdrehen, das dauert zu lange.
  film.cut(w, { shot: 'markt-gasse' });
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
  for (const s of Object.values(reel).flat()) for (const [aspect, bild] of [[16 / 9, s.frame], [390 / 844, s.hochkant ?? s.frame]] as const) for (const u of [0, 0.5, 1]) {
    cam.aspect = aspect;
    bild(u, w, pos, look);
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
