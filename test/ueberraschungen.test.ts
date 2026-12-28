// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { makeRng } from '../src/core/math.ts';
import { Director, makeShots } from '../src/film.ts';
import type { BoardEntry, ViewEvent } from '../src/contract.ts';
import { network } from '../src/regions/network.ts';
import { AUFTRITTE } from '../src/regions/klemmenau/katzenwarte/auftritte.ts';
import { RUHT } from '../src/regions/klemmenau/katzenwarte/tischgang.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { zuschauer } from '../src/sim/katzenpublikum.ts';
import { SimPort } from '../src/sim/port.ts';
import { katzen } from '../src/sim/stories/katze.ts';
import { World } from '../src/sim/world.ts';
import { takeSeat } from '../src/ui/shell.ts';
import { SPIELBILDER } from '../src/ui/spiel-bilder.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import { LISTE } from '../src/view/mittendrin/ueberraschungen.ts';

const ink = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
const canvas = () => Object.assign(new EventTarget(), { setPointerCapture: () => {}, width: 1, height: 1, style: {}, getContext: () => ink }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 1280, innerHeight: 720, document: { createElement: canvas }, addEventListener: () => {} });
const nichts = () => {};
const spiel = (stunde: number) => {
  const w = new World(network.lines[0]!.trains), shown = new Shown(w), set = citySetting(shown), spot = { x: 384, y: -4, z: 33 };
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  w.hour = stunde;
  const port = new SimPort(shown, { touch: nichts, puff: nichts }, { panel: spot, levers: Array(5).fill(spot), view: set.view }), rig = new CameraRig(new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), set);
  const view = new Session(canvas(), shown, port, rig, new Director(makeShots(), new FilmGuard(set), makeRng(7)), [], { seat: () => 0, front: () => 0, both: () => false } as never);
  view.setup({ autoFilm: true, blur: 'dezent' }, false);
  view.order({ kind: 'frei' });
  const gesagt: ViewEvent[] = [];
  view.on((e) => void (e.kind === 'antwort' && gesagt.push(e)));
  const run = (sek: number): void => { for (let t = 0; t < sek; t += 1 / 15) w.step(1 / 15), port.tick(), view.update(1 / 15); };
  run(1);
  return { w, view, port, rig, run, gesagt, kachel: (p: string): BoardEntry => view.board().find((e) => e.picture === p)! };
};

test('Jede Kachel startet mittags wie nachts mit einem Tipp, nötigenfalls zur passenden Stunde, und sagt einen Satz dazu', () => {
  for (const stunde of [12, 1]) for (const { bild, läuft, satz } of LISTE) {
    const { w, view, port, run, gesagt, kachel } = spiel(stunde), e = kachel(bild);
    assert.ok(SPIELBILDER[bild] && e.group === 'staunen', bild);
    assert.ok(!e.later || 'hour' in e.later, `${bild} um ${stunde}: ${JSON.stringify(e.later)}`);
    takeSeat(port, view, e);
    run(1);
    assert.ok(läuft(w), `${bild} um ${stunde}`);
    assert.ok(gesagt.some((g) => g.kind === 'antwort' && g.answer.ok && g.answer.text === satz), bild);
    // Es läuft immer nur ein großes Ereignis, und die Tafel sagt, warum.
    if (w.events.szene) continue;
    for (const f of view.board().filter((q) => q.group === 'staunen')) assert.ok(f.later && 'why' in f.later, `${bild}: ${f.picture}`);
  }
});

test('Die Kamera zeigt die Katze, geht beim Spaziergang mit und lässt los, sobald jemand selbst schaut', () => {
  const { w, view, port, rig, run, kachel } = spiel(10);
  takeSeat(port, view, kachel('tischgang'));
  const p = new THREE.Vector3();
  for (let t = 0; t < 40; t += 2) {
    run(2);
    const a = w.events.auftritt!;
    if (a.t < 8) continue;
    if (a.t > RUHT[1] - 3.6 && a.t < RUHT[1] + 2.7) {
      // Unter den Leuten: Mindestens einer ist groß im Bild.
      const da = [...zuschauer(w).keys()].filter((q) => (p.set(q.x, 1, q.z).project(rig.cam), p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && rig.cam.position.distanceTo(new THREE.Vector3(q.x, 1, q.z)) < 32));
      assert.ok(da.length, `bei ${a.t.toFixed(0)} s niemand im Bild`);
      continue;
    }
    const k = p.set(...AUFTRITTE.tischgang.kopf(a.t)).project(rig.cam);
    assert.ok(k.z < 1 && Math.abs(k.x) < 0.7 && Math.abs(k.y) < 0.95, `bei ${a.t.toFixed(0)} s: ${k.x.toFixed(2)} ${k.y.toFixed(2)}`);
    // Von vorn oder schräg von vorn, bis sie über den Rahmen geht
    if (a.t > 38) continue;
    const { ry } = AUFTRITTE.tischgang.platz(a.t), [x, , z] = AUFTRITTE.tischgang.kopf(a.t);
    assert.ok(Math.cos(Math.atan2(rig.cam.position.x - x, rig.cam.position.z - z) - ry) > 0.5, `bei ${a.t.toFixed(0)} s von hinten`);
  }
  const zwei = spiel(10);
  takeSeat(zwei.port, zwei.view, zwei.kachel('tischgang'));
  zwei.run(10);
  zwei.rig.jump({ x: -12, z: 5, dist: 40 }, true);
  zwei.rig.onInput();
  zwei.run(5);
  assert.ok(Math.hypot(zwei.rig.shown.x + 12, zwei.rig.shown.z - 5) < 6);
});

test('Ohne Strom nennt sie den Grund, und G9 bleibt, wie es ist', () => {
  const { w, view, port, run, kachel } = spiel(10), g9 = () => { const { state, facts: { vertrauen, brav, da, blick } } = w.stories.get(katzen); return [state, vertrauen, brav, da, blick]; }, vorher = g9();
  w.power.failed[3] = true;
  for (const p of ['tapp', 'tischgang']) assert.ok('why' in kachel(p).later!, p);
  w.power.failed[3] = false;
  takeSeat(port, view, kachel('tapp'));
  assert.equal(w.events.auftritt?.was, 'rad');
  run(1);
  assert.equal(w.events.t.katze, -1);
  assert.deepEqual(g9(), vorher);
});
