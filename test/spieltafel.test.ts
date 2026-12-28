// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Director, makeShots } from '../src/film.ts';
import { makeRng } from '../src/core/math.ts';
import type { BoardEntry, BoardPicture, Ref } from '../src/contract.ts';
import { network } from '../src/regions/network.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { takeSeat } from '../src/ui/shell.ts';
import { places } from '../src/view/cabin/places.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import { plätze } from '../src/view/mittendrin/index.ts';

const ink = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
const canvas = () => Object.assign(new EventTarget(), { width: 1, height: 1, style: {}, getContext: () => ink }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 1280, innerHeight: 720, document: { createElement: canvas }, addEventListener: () => {} });
const { Rolling } = await import('../src/view/rolling/fleet.ts');

const nichts = () => {}, w = new World(network.lines[0]!.trains), shown = new Shown(w), set = citySetting(shown), spot = { x: 384, y: -4, z: 33 }, rolling = new Rolling(w);
const port = new SimPort(shown, { touch: nichts, puff: nichts }, { panel: spot, levers: Array(5).fill(spot), view: set.view });
const rig = new CameraRig(new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), set);
const view = new Session(canvas(), shown, port, rig, new Director(makeShots(), new FilmGuard(set), makeRng(7)), [], { seat: (t, out, sight) => rolling.passenger(t, out, sight) ?? rolling.eye(t, out), front: (t, out) => rolling.eye(t, out), both: (t) => rolling.seats(t) });
view.setup({ autoFilm: true, blur: 'dezent' }, false);
Object.assign(places, plätze({ calm: () => false, hoch: () => false, puff: nichts, rider: nichts, leute: nichts, winkt: nichts, ballon: nichts, schein: nichts }));
const run = (sec: number) => {
  for (let t = 0; t < sec; t += 1 / 15) {
    w.step(1 / 15);
    port.tick();
    view.update(1 / 15);
  }
};
const uhr = (hour: number) => {
  view.order({ kind: 'frei' });
  port.ask({ kind: 'stunde', hour });
  run(1);
};
const eintrag = (p: BoardPicture): BoardEntry => view.board().find((e) => e.picture === p)!;
const PLÄTZE = view.board().filter((e) => e.group === 'platz').map((e) => e.picture);
/** Tippt wie die Tafel, und wer woandershin geschickt wird, versucht es später noch einmal. */
const setzt = (p: BoardPicture): void => {
  const e = eintrag(p), got = takeSeat(port, view, e), m = view.mode(), o = got.order;
  assert.equal(got.later && 'why' in got.later ? got.later.why : '', '', p);
  assert.ok(o.kind === 'mitfahren' && m.kind === 'mitfahren' && m.on === o.on, `${p}: ${m.kind}`);
  run(4);
  const danach = view.mode();
  assert.ok(danach.kind === 'mitfahren' && danach.on === o.on, `${p}: nach vier Sekunden ${danach.kind}`);
};

test('Die Tafel zeigt zu jeder Stunde dieselben neun Plätze, und wer einen antippt, sitzt dort, notfalls zur passenden Uhrzeit', () => {
  assert.equal(PLÄTZE.length, 9);
  for (const hour of [23, 12]) for (const p of PLÄTZE) {
    uhr(hour);
    assert.deepEqual(view.board().filter((e) => e.group === 'platz').map((e) => e.picture), PLÄTZE);
    setzt(p);
  }
});

test('Außerhalb der Zeit nennt der Platz die Stunde, und genau dann ist er offen', () => {
  uhr(23);
  const zu = view.board().filter((e) => e.later && 'hour' in e.later).map((e) => e.picture);
  assert.deepEqual(zu, ['ballon', 'kirche', 'feuer', 'zipper', 'paket']);
  for (const p of zu) {
    uhr(23);
    const { later } = eintrag(p);
    port.ask({ kind: 'stunde', hour: (later as { hour: number }).hour });
    run(0.2);
    assert.equal(eintrag(p).later && 'hour' in eintrag(p).later!, undefined, p);
  }
  uhr(23);
  assert.ok(view.seat('ort:kirche')?.later, 'die Fahrkarte der Kirche weiß es auch');
});

test('Ohne Strom führt die Gondel zur Elektrikerin statt ins Leere', () => {
  uhr(12);
  w.power.failed[4] = true;
  run(3);
  const e = eintrag('gondel');
  assert.ok(e.later && 'why' in e.later);
  takeSeat(port, view, e);
  assert.equal(view.mode().kind, 'begleiten');
  w.power.failed[4] = false;
  run(3);
});

test('Die Reißverschlussbahn fährt nach dem Sprung auf ihre Stunde gleich los', () => {
  uhr(23);
  takeSeat(port, view, eintrag('zipper'));
  run(3);
  const start = rig.cam.position.clone();
  run(12);
  assert.ok(rig.cam.position.distanceTo(start) > 3, `nur ${rig.cam.position.distanceTo(start).toFixed(1)} weit`);
});

test('Was man ausprobieren kann, geht dort mit dem nächsten Tipp, quer und hochkant', () => {
  const antworten: string[] = [];
  view.on((e) => e.kind === 'antwort' && antworten.push(e.answer.ok ? 'ja' : `nein: ${e.answer.text}`));
  for (const [breit, hoch] of [[1280, 720], [390, 844]]) {
    Object.assign(globalThis, { innerWidth: breit, innerHeight: hoch });
    view.resize();
    for (const e of view.board().filter((q) => q.group === 'tun')) {
      uhr(12);
      takeSeat(port, view, eintrag(e.picture));
      for (let t = 0; t < 8; t += 1 / 4) view.update(1 / 4);
      const wo = `${e.picture} ${breit}`, { order } = e;
      if (e.picture === 'schneeball') {
        antworten.length = 0;
        view.activate('boden');
        assert.deepEqual(antworten, ['ja'], wo);
      } else if (e.picture === 'baum') assert.notEqual(view.stage(), 'region', wo);
      else if (order.kind === 'reisen') assert.equal(view.onScreen(order.to as Ref)?.edge, false, wo);
      else assert.equal(view.mode().kind, 'begleiten', wo);
    }
  }
});
