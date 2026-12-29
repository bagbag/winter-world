import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { RegionPlan } from '../src/regions/contract.ts';
import { World } from '../src/sim/world.ts';
import { regionBlocks } from '../src/view/camera/city.ts';
import { hidden } from '../src/view/camera/evade.ts';
import { driveOf } from '../src/view/camera/gestures.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import { Sight, type Solid } from '../src/view/camera/sight.ts';
import { blockSolid, citySolids, cityTerrain, cityWalls, movers } from '../src/view/camera/solids.ts';
import { type Subject } from '../src/view/camera/subjects.ts';
import { plantTrees } from '../src/view/nature.ts';
import { MARKET, PEAK, heightAt, stalls } from '../src/world/layout.ts';
import { flat, rigOf } from './camera-welt.ts';

const FPS = 60;
const house: Solid = { kind: 'quader', x: 0, z: 6, ry: 0, w: 8, d: 5, y0: 0, y1: 5 };
const still = (x: number, z: number): Subject => ({ key: 'ziel', known: false, wide: 0.3, tall: 0.3, at: (_, o) => (Object.assign(o, { x, y: 0.9, z }), true) });

const run = (r: CameraRig, sec: number, each?: () => void): void => {
  for (let i = 0; i < sec * FPS; i++) {
    r.update(1 / FPS, false);
    each?.();
  }
};
const cover = (r: CameraRig): number => hidden(r.set.sight, r.shown.x, r.shown.y, r.shown.z, r.shown.yaw, r.shown.pitch, r.shown.dist, { wide: 0.3, tall: 0.3, half: Math.tan((16 * Math.PI) / 180), aspect: 16 / 9 });

test('Sicht: Wand, Dach, Kegel und Gelände verdecken, daneben und darüber ist frei', () => {
  const s = new Sight(flat, [house, { kind: 'dach', x: 30, z: 0, ry: 0, w: 8, d: 6, y0: 3, y1: 6 }, { kind: 'kegel', x: -30, z: 0, r0: 2, r1: 0.1, y0: 0, y1: 8 }]);
  assert.equal(s.clear(0, 1, 0, 0, 1, 20), false);
  assert.equal(s.clear(0, 1, 0, 0, 30, 20), true);
  assert.equal(s.clear(9, 1, 0, 9, 1, 20), true);
  assert.equal(s.clear(30, 4, -10, 30, 4, 10), false, 'durch das Dach');
  assert.equal(s.clear(30, 5.5, -10, 30, 5.5, 10), false, 'knapp unter dem First');
  assert.equal(s.clear(30, 1, -10, 30, 1, 10), true, 'unter dem Dach hindurch');
  assert.equal(s.clear(-31.5, 6, -10, -31.5, 6, 10), true, 'neben der Spitze');
  assert.equal(s.clear(-31.5, 0.5, -10, -31.5, 0.5, 10), false);
  assert.equal(s.clear(60, 3, 0, 70, -3, 0), false, 'in den Boden');
});

test('Begleiten: ein Haus vor dem Ziel, die Kamera findet daneben oder darüber freie Sicht', () => {
  const r = rigOf([house]);
  r.jump({ x: 0, z: 0, yaw: 0, pitch: 0.42, dist: 15 }, true);
  assert.ok(cover(r) >= 0.4, 'Vorbedingung: anfangs verdeckt');
  r.follow(still(0, 0), 15, 'Ziel', false);
  run(r, 5);
  assert.ok(cover(r) < 0.1, `Verdeckung ${cover(r)}`);
});

test('Begleiten: ein Haus taucht auf, die Kamera weicht ohne Sprung aus', () => {
  let block: Solid[] = [];
  const r = rigOf([], { movers: () => block });
  r.follow(still(0, 0), 15, 'Ziel', false);
  run(r, 4);
  const at = r.shown.yaw;
  block = [{ ...house, x: Math.sin(at) * 6, z: Math.cos(at) * 6, ry: at }];
  let last = r.shown.yaw, speed = 0, fastest = 0, jolt = 0;
  run(r, 6, () => {
    const v = (r.shown.yaw - last) * FPS;
    jolt = Math.max(jolt, Math.abs(v - speed) * FPS);
    fastest = Math.max(fastest, Math.abs(v));
    speed = v;
    last = r.shown.yaw;
  });
  assert.ok(cover(r) < 0.1);
  assert.ok(fastest < 1, `Drehtempo ${fastest}`);
  assert.ok(jolt < 6, `Beschleunigung ${jolt}`);
});

test('Wer dreht, behält seinen Winkel, auch wenn etwas im Weg ist', () => {
  const r = rigOf([house]);
  r.follow(still(0, 0), 15, 'Ziel', false);
  run(r, 5);
  // zurück vor das Haus
  r.turn(-r.shown.yaw, 0.42 - r.shown.pitch);
  run(r, 1);
  const yaw = r.shown.yaw, pitch = r.shown.pitch;
  run(r, 5);
  assert.ok(Math.abs(r.shown.yaw - yaw) < 0.02 && Math.abs(r.shown.pitch - pitch) < 0.02, `${yaw} → ${r.shown.yaw}`);
  assert.ok(r.peep.amount > 0.9, 'dafür wird das Hindernis durchsichtig');
});

test('Flug: jede Eingabe hält ihn an, Zurück führt zum vorigen Blick', () => {
  const r = rigOf([]);
  r.jump({ x: -60, z: 10, yaw: 0.3, pitch: 0.6, dist: 60 }, true);
  run(r, 0.1);
  const before = { ...r.shown };
  r.travel({ x: 70, z: -20, dist: 40 }, 'Drüben', false);
  run(r, 5);
  assert.ok(Math.hypot(r.shown.x - 70, r.shown.z + 20) < 0.5);
  assert.equal(r.previous(), 'voriger Blick');
  assert.ok(r.back(false));
  run(r, 5);
  assert.ok(Math.hypot(r.shown.x - before.x, r.shown.z - before.z) < 0.5 && Math.abs(r.shown.dist - before.dist) < 0.5);
  assert.equal(r.previous(), null);
  r.travel({ x: 70, z: -20, dist: 40 }, 'Drüben', false);
  run(r, 1);
  r.pan(1, 0);
  const x = r.shown.x;
  run(r, 2);
  assert.equal(r.flying, false);
  assert.ok(Math.abs(r.shown.x - x) < 6 && r.shown.x < 60, 'bleibt unterwegs stehen');
});

test('Ruhige Darstellung: kein Gleiten, der Wechsel liegt unter der Abblende', () => {
  const r = rigOf([]);
  r.jump({ x: -60, z: 10, dist: 60 }, true);
  r.travel({ x: 70, z: 0, dist: 40 }, 'Drüben', true);
  let last = r.shown.x, dark = 0;
  for (let i = 0; i < 60; i++) {
    r.update(1 / FPS, true);
    if (Math.abs(r.shown.x - last) > 0.01) dark = r.veil;
    last = r.shown.x;
  }
  assert.ok(Math.abs(last - 70) < 0.1 && dark > 0.85, `Abblende ${dark}`);
});

test('Tischgrenze und Zoomgrenze halten', () => {
  const r = rigOf([]);
  for (let i = 0; i < 80; i++) r.pan(-900, 0);
  r.zoom(1e-6);
  run(r, 3);
  assert.ok(r.shown.x <= 120.001);
  assert.ok(Math.abs(r.height - 3.4) < 0.1);
  r.zoom(1e6);
  run(r, 3);
  assert.ok(Math.abs(r.height - 166) < 2);
});

test('Schauebene: vor der Fabrik führt Ziehen durch die Etagen und oben weich ins Gelände', () => {
  const r = rigOf([], { sight: new Sight(cityTerrain, []), walls: cityWalls }), w = cityWalls[0]!;
  r.jump({ x: -81, y: w.low, z: 74, yaw: 0, pitch: 0.1, dist: 24 }, true);
  let low = Infinity, high = -Infinity, step = 0, last = r.shown.y;
  for (let i = 0; i < 260; i++) {
    r.pan(0, 8);
    r.update(1 / FPS, false);
    low = Math.min(low, r.shown.y);
    high = Math.max(high, r.shown.y);
    step = Math.max(step, Math.abs(r.shown.y - last));
    last = r.shown.y;
  }
  assert.ok(low < w.low + 0.5 && high > w.high(0) - 1.5, `${low} … ${high}`);
  assert.ok(step < 1, `größter Schritt ${step}`);
  assert.ok(r.goal.z < 71, 'hinter der Kante geht es auf dem Berg weiter');
  // Kurz hinter der Kuppe anhalten: Die Kamera darf nicht in der Fabrik zurückbleiben und auch nicht hinausspringen.
  r.jump({ x: -84, y: 17, z: 74, yaw: 0, pitch: 0.12, dist: 26 }, true);
  r.update(1 / FPS, false);
  let hop = 0, was = r.cam.position.y;
  for (let i = 0; i < 400; i++) {
    if (r.goal.z > 49) r.pan(0, 10);
    r.update(1 / FPS, false);
    hop = Math.max(hop, Math.abs(r.cam.position.y - was));
    was = r.cam.position.y;
  }
  const p = r.cam.position;
  assert.ok(r.goal.z < 50 && !r.set.sight.inHollow(p.x, p.y, p.z), `Kamera steckt in der Fabrik: ${p.toArray()}`);
  assert.ok(hop < 1.5, `größter Kamerasprung ${hop}`);
});

test('Bauten der Regionen: Oberkante zählt ab Boden, auch auf dem Berg, und die Stadt bleibt bei ihren genauen Körpern', () => {
  const block = { x: PEAK.x, z: PEAK.z, ry: 0, w: 4, d: 4, top: 3, solid: true }, y = heightAt(block.x, block.z), s = new Sight(cityTerrain, [blockSolid(block)]);
  assert.ok(y > 20, 'der Fall braucht einen Berg');
  assert.ok(!s.clear(block.x - 9, y + 2.5, block.z, block.x + 9, y + 2.5, block.z), 'knapp unter der Oberkante ist es verdeckt');
  assert.ok(s.clear(block.x - 9, y + 3.5, block.z, block.x + 9, y + 3.5, block.z), 'darüber ist es frei');
  const deck = new Sight(cityTerrain, [blockSolid({ ...block, base: y + 5 })]);
  assert.ok(!deck.clear(block.x - 9, y + 7.5, block.z, block.x + 9, y + 7.5, block.z), 'mit eigenem Fuß zählt die Oberkante ab dort');
  assert.ok(deck.clear(block.x - 9, y + 4, block.z, block.x + 9, y + 4, block.z), 'und unter dem Fuß ist es frei');
  const plan = (key: 'stadt' | 'harzmeer') => ({ key, plots: [], places: [], blocks: [block], districts: { platz: { places: [], blocks: [{ ...block, top: 5 }] } } }) as unknown as RegionPlan;
  assert.deepEqual(regionBlocks([plan('stadt'), plan('harzmeer')]).map((b) => b.top), [3, 5]);
});

test('Freie Ansicht: über einem Steg zielt sie auf den Steg, daneben auf den Boden', () => {
  const pier = { ...flat, height: () => -7, floor: (x: number) => (Math.abs(x) < 5 ? 0 : -7) }, r = rigOf([], { sight: new Sight(pier, []) });
  r.jump({ x: 0, z: 0, yaw: 0, pitch: 0.5, dist: 20 }, true);
  assert.equal(r.goal.y, 0.9);
  r.jump({ x: 30, z: 0 }, true);
  assert.equal(r.goal.y, -6.1);
});

test('Marktbude: das offene Vordach verdeckt die Verkäuferin von vorn oben, durch die Tür ist sie zu sehen', () => {
  const w = new World(), sight = new Sight(cityTerrain, citySolids(plantTrees()));
  Object.assign(w.market.booths[5]!, { open: 1, staffed: true, stock: 12 });
  sight.movers(movers(w));
  // Brusthöhe der Verkäuferin auf ihrem Podest
  const s = stalls[5]!, y = MARKET.podest.h + 0.86, z = s.z - MARKET.podest.z;
  const from = (yaw: number, pitch: number, d: number) => sight.clear(s.x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d, s.x, y, z, undefined, 1 - 0.25 / d);
  assert.equal(from(-2.49, 0.42, 11.3), false);
  assert.equal(from(1.25, 0.2, 15), true);
});

test('Durchblick: eine halb verdeckte Figur genügt, eine fast freie nicht', () => {
  // Die Wand deckt von unten: einmal bis knapp unter die Mitte, einmal nur die Füße
  for (const [top, open] of [[0.85, true], [0.4, false]] as const) {
    const r = rigOf([{ kind: 'quader', x: 0, z: 1, ry: 0, w: 60, d: 0.2, y0: 0, y1: top + 0.4 }]);
    r.follow(still(0, 0), 15, 'Ziel', false);
    run(r, 5);
    // Selbst zurückgedreht: Die Kamera behält den Winkel und weicht nicht aus.
    r.turn(-r.shown.yaw, 0.42 - r.shown.pitch);
    run(r, 4);
    assert.equal(cover(r) >= 0.4, false, 'die Mitte ist frei');
    assert.equal(r.peep.amount > 0.9, open, `Wand ${top}: ${r.peep.amount}`);
  }
});

test('Tasten: Plus und Minus auf deutscher und englischer Tastatur', () => {
  const k = (key: string, code: string, shiftKey = false) => driveOf({ key, code, shiftKey });
  assert.deepEqual(k('+', 'BracketRight'), ['zoom', -1]);
  assert.deepEqual(k('-', 'Slash'), ['zoom', 1]);
  assert.deepEqual(k('=', 'Equal'), ['zoom', -1]);
  assert.deepEqual(k('+', 'Equal', true), ['zoom', -1]);
  assert.equal(k('=', 'Digit0', true), null, 'Umschalt+0 ist auf deutscher Tastatur kein Zoom');
  assert.deepEqual(k('W', 'KeyW', true), ['y', -1]);
  assert.equal(k('Enter', 'Enter'), null);
});

test('Freie Ansicht: Nach Schieben oder Zoomen steht die Kamera still, auch wenn ein Zug durchs Bild fährt', () => {
  let t = 0;
  const zug = (): Solid[] => [{ kind: 'quader', x: -30 + t * 6, z: 7, ry: 0, w: 14, d: 2, y0: 0, y1: 3.4 }];
  for (const tu of [(r: CameraRig) => r.zoom(0.9), (r: CameraRig) => r.pan(40, 0)]) {
    t = 0;
    const r = rigOf([{ ...house, x: 7 }], { movers: zug });
    r.jump({ x: 0, z: 0, yaw: 0.2, pitch: 0.3, dist: 16 }, true);
    tu(r);
    run(r, 2, () => (t += 1 / FPS));
    const at = r.cam.position.clone(), q = r.cam.quaternion.clone();
    let far = 0, turn = 0;
    run(r, 10, () => {
      t += 1 / FPS;
      far = Math.max(far, r.cam.position.distanceTo(at));
      turn = Math.max(turn, r.cam.quaternion.angleTo(q));
    });
    assert.ok(far < 0.02 && turn < 0.002, `von selbst bewegt: ${far.toFixed(2)} weit, ${((turn * 180) / Math.PI).toFixed(1)} Grad`);
  }
});

test('Drehen: Die Stelle unter dem Finger bleibt liegen, auch auf einem Haus vor der Bildmitte', () => {
  const r = rigOf([house]), box = { w: 1440, h: 810 };
  r.jump({ x: 0, z: -6, yaw: 0, pitch: 0.5, dist: 60 }, true);
  run(r, 1);
  const seen = (p: { x: number; z: number }, y: number): THREE.Vector3 => {
    r.cam.updateMatrixWorld();
    return new THREE.Vector3(p.x, y, p.z).project(r.cam);
  };
  for (const [px, py] of [[300, 640], [1000, 500]] as const) {
    r.cam.updateMatrixWorld();
    const at = r.achse(px, py)!, was = seen(at, 0);
    assert.ok(Math.abs(((was.x + 1) / 2) * box.w - px) < 3, 'getroffen wird die Stelle unter dem Zeiger');
    for (let i = 0; i < 20; i++) r.turn(0.03, 0, at);
    run(r, 2);
    // Um eine senkrechte Achse durch die Stelle gedreht: Abstand und Richtung zur Kamera bleiben, sie steht im Bild fest.
    assert.ok(seen(at, 0).distanceTo(was) < 0.02, `${px},${py} wandert`);
  }
  r.jump({ x: 0, z: -6, yaw: 0, pitch: 0.3, dist: 60 }, true);
  run(r, 1);
  const mid = r.achse()!, c = r.cam.position;
  assert.ok(Math.hypot(mid.x - c.x, mid.z - c.z) < Math.hypot(r.shown.x - c.x, r.shown.z - c.z) - 1, 'ein Haus davor ist der Drehpunkt, nicht die Stelle dahinter');
});

test('Schärfe: liegt auf dem Turm in der Bildmitte, nicht auf dem Boden dahinter, und ein Mast zählt nicht', () => {
  const at = (solid: Solid): CameraRig => {
    const r = rigOf([solid]);
    r.jump({ x: 0, z: -20, yaw: 0, pitch: 0.4, dist: 60 }, true);
    run(r, 0.5);
    return r;
  };
  const tower = at({ kind: 'quader', x: 0, z: 6, ry: 0, w: 9, d: 5, y0: 0, y1: 30 }), front = tower.cam.position.z - 8.5;
  assert.ok(tower.schärfe < tower.shown.dist * 0.75 && Math.abs(tower.schärfe * Math.cos(0.4) - front) < 3, `${tower.schärfe}`);
  assert.ok(at({ kind: 'quader', x: 0, z: 6, ry: 0, w: 0.3, d: 0.3, y0: 0, y1: 30 }).schärfe > 50, 'der Mast zieht die Schärfe nicht zu sich');
});

test('Heranholen: vor einem großen Bau ist Schluss, an einem kleinen davor kommt man vorbei', () => {
  const berg: Solid = { kind: 'quader', x: 0, z: 0, ry: 0, w: 24, d: 24, y0: 0, y1: 20 };
  const nah = (s: Solid): CameraRig => {
    const r = rigOf([s]);
    r.jump({ x: 0, z: 0, yaw: 0, pitch: 0.3, dist: 40 }, true);
    for (let i = 0; i < 40; i++) r.zoom(0.9), r.update(1 / FPS, false);
    run(r, 4);
    return r;
  };
  const r = nah(berg);
  assert.ok(!r.set.sight.crowded(r.cam.position.x, r.cam.position.y, r.cam.position.z, 0.45), 'steht im Bau');
  assert.ok(r.shown.dist < 20, `bleibt zu weit weg: ${r.shown.dist}`);
  assert.ok(nah({ ...berg, z: 12, w: 3, d: 3 }).shown.dist < 7);
  // Hineingeschoben: Nach dem Loslassen steht sie wieder davor.
  const q = rigOf([berg]);
  q.jump({ x: 30, z: 0, yaw: 0, pitch: 0.3, dist: 6 }, true);
  q.goal.x = 0;
  q.pan(1, 0);
  run(q, 3);
  assert.ok(!q.set.sight.crowded(q.cam.position.x, q.cam.position.y, q.cam.position.z, 0.45), 'bleibt im Bau stecken');
});
