import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { PersonId, VehicleId } from '../src/contract.ts';
import { makeRng } from '../src/core/math.ts';
import { Director, WELT, makeShots } from '../src/film.ts';
import { network } from '../src/regions/network.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';

// So viel Browser, wie Session, Gesten und Ringe beim Aufbau anfassen
const ink = new Proxy({}, { get: () => () => {}, set: () => true });
const canvas = () => Object.assign(new EventTarget(), { style: {}, getContext: () => ink }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 1280, innerHeight: 720, document: { createElement: canvas }, addEventListener: () => {} });

const spot = { x: 384, y: -4, z: 33 }, w = new World(network.lines[0]!.trains), shown = new Shown(w), set = citySetting(shown);
for (let i = 0; i < 150; i++) w.step(1 / 30);
const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: set.view });
const start = () => {
  const rig = new CameraRig(new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), set), film = new Director(makeShots(), new FilmGuard(set), makeRng(7));
  const view = new Session(canvas(), shown, port, rig, film, [], { seat: () => null, front: () => null, both: () => true });
  view.setup({ autoFilm: true, blur: 'dezent' }, false);
  const run = (sec: number) => {
    for (let t = 0; t < sec; t += 1 / 30) {
      w.step(1 / 30);
      view.update(1 / 30);
    }
  };
  /** Nur die Kamera wartet, die Welt steht. */
  const wait = (sec: number) => {
    for (let t = 0; t < sec; t += 1 / 4) view.update(1 / 4);
  };
  return { rig, film, view, run, wait };
};

test('Wer im Film jemanden antippt, behält ihn im Blick: Der Film hält an', () => {
  const { rig, view, run } = start();
  run(4);
  assert.equal(view.mode().kind, 'film');
  view.activate('boden');
  assert.equal(view.mode().kind, 'film', 'ein Tipp auf den Boden hält nichts an');
  view.activate('ort:markt');
  assert.equal(view.mode().kind, 'frei');
  const at = rig.cam.position.clone();
  run(3);
  assert.ok(rig.cam.position.distanceTo(at) < 8, `Kamera ging ${rig.cam.position.distanceTo(at)} weiter`);
});

test('Wer einen Zug sucht, hat ihn sechs Sekunden später noch vor sich', () => {
  for (const id of port.vehicles().filter((v) => !v.startsWith('fahrzeug:auto'))) {
    const { view, run } = start();
    view.order({ kind: 'reisen', to: id });
    assert.deepEqual(view.mode(), { kind: 'begleiten', who: id });
    run(6);
    assert.equal(view.onScreen(id)?.edge, false, id);
  }
});

test('Wer mitfährt und denselben Zug aufruft, bleibt sitzen', () => {
  const { view } = start(), id: VehicleId = 'fahrzeug:zug-0';
  view.order({ kind: 'mitfahren', on: id, who: null });
  view.order({ kind: 'reisen', to: id });
  assert.equal(view.mode().kind, 'mitfahren');
});

test('Der Film geht dort weiter, wo man hinschaut', () => {
  const { rig, film, view, wait } = start();
  wait(1);
  view.order({ kind: 'frei' });
  rig.jump({ x: 260, z: 0, dist: 60 }, true);
  view.order({ kind: 'film' });
  assert.equal(film.shot, WELT);
  assert.equal(film.at, 'klemmenau', 'danach geht es hier weiter');

  view.order({ kind: 'frei' });
  rig.jump({ x: -240, z: 0, dist: 60 }, true);
  view.order({ kind: 'abwählen' });
  wait(80);
  assert.equal(view.mode().kind, 'film');
  assert.equal(film.at, 'streichholzwald', 'auch wenn er von selbst übernimmt');
  assert.notEqual(film.shot, WELT, 'dann ohne den Blick über die Welt');

  view.order({ kind: 'reisen', to: 'tisch' });
  wait(4);
  view.order({ kind: 'film' });
  assert.equal(film.shot, WELT, 'wer den Rundgang startet, sieht zuerst die ganze Welt');
  assert.notEqual(film.at, 'streichholzwald', 'dort war er gerade');
});

test('Wo es nichts zu filmen gibt, übernimmt der Film nicht von selbst', (c) => {
  const { film, rig, view, wait } = start(), bare = port.atlas.regions.find((r) => !film.has(r.id.slice(7) as never));
  if (!bare) return c.skip('Jede Gegend hat Einstellungen');
  view.order({ kind: 'frei' });
  rig.jump({ x: bare.at.x, z: bare.at.z, dist: 60 }, true);
  wait(80);
  assert.equal(view.mode().kind, 'frei');
  view.order({ kind: 'film' });
  assert.equal(view.mode().kind, 'film', 'auf Wunsch schon, in der nächsten Gegend');
});

test('Jemand, der im Zug sitzt, wird mit dem Zug begleitet', () => {
  const { view, run } = start();
  let id: PersonId | undefined;
  for (let i = 0; i < 400 && !(id = port.people().find((p) => { const b = port.body(p)!; return b.kind === 'mensch' && port.carrier(b.it)?.startsWith('fahrzeug:') && !port.carrier(b.it)!.startsWith('fahrzeug:auto'); })); i++) w.step(1 / 3);
  assert.ok(id, 'niemand fährt Zug');
  view.order({ kind: 'reisen', to: id });
  assert.deepEqual(view.mode(), { kind: 'begleiten', who: id });
  run(4);
  assert.equal(view.onScreen(id)?.edge, false);
});
