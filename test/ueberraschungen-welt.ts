import * as THREE from 'three';
import { makeRng } from '../src/core/math.ts';
import { Director, makeShots } from '../src/film.ts';
import type { BoardEntry, ViewEvent } from '../src/contract.ts';
import { network } from '../src/regions/network.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';

/** Eigene Welt mit Kamera und Tafel, ohne Bild, bei klarem Wetter und ohne Zufall */
const ink = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
const canvas = () => Object.assign(new EventTarget(), { setPointerCapture: () => {}, width: 1, height: 1, style: {}, getContext: () => ink }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 1280, innerHeight: 720, document: { createElement: canvas }, addEventListener: () => {} });
const nichts = () => {};
export const spiel = (stunde: number) => {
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
  const run = (sek: number, je?: () => void): void => { for (let t = 0; t < sek; t += 1 / 15) w.step(1 / 15), port.tick(), view.update(1 / 15), je?.(); };
  run(1);
  return { w, view, port, rig, run, gesagt, kachel: (p: string): BoardEntry => view.board().find((e) => e.picture === p)! };
};
