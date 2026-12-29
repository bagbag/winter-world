import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Answer, PersonId, PlaceId, Ref, VehicleId, ViewEvent } from '../src/contract.ts';
import { makeRng } from '../src/core/math.ts';
import { Director, makeShots } from '../src/film.ts';
import { network } from '../src/regions/network.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { BERG, amBerg } from '../src/regions/harzmeer/eiskante/masse.ts';
import { PINGUINE, UMLAUF, pinguine } from '../src/regions/harzmeer/eiskante/schlange.ts';
import { klopfen } from '../src/sim/antworten.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import type { Tiefe } from '../src/view/picking.ts';
import { houses } from '../src/world/layout.ts';

// So viel Browser, wie Session, Gesten und Ringe beim Aufbau anfassen
const ink = new Proxy({}, { get: () => () => {}, set: () => true });
const canvas = () => Object.assign(new EventTarget(), { style: {}, getContext: () => ink, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 844, innerHeight: 390, document: { createElement: canvas }, addEventListener: () => {}, matchMedia: () => ({ matches: true }) });

const spot = { x: 384, y: -4, z: 33 };
const start = (tiefe?: Tiefe) => {
  const w = new World(network.lines[0]!.trains), shown = new Shown(w), set = citySetting(shown), klang: string[] = [];
  for (let i = 0; i < 150; i++) w.step(1 / 30);
  const port = new SimPort(shown, { touch: (n) => klang.push(n), puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: set.view });
  const rig = new CameraRig(new THREE.PerspectiveCamera(32, 844 / 390, 0.3, 2500), set), el = canvas();
  const view = new Session(el, shown, port, rig, new Director(makeShots(), new FilmGuard(set), makeRng(7)), [], { seat: () => null, front: () => null, both: () => true }, undefined, undefined, tiefe);
  view.setup({ autoFilm: false, blur: 'dezent' }, false);
  view.order({ kind: 'frei' });
  const events: ViewEvent[] = [];
  view.on((e) => events.push(e));
  const finger = (kind: string, x: number, y: number, art = 'touch') => el.dispatchEvent(Object.assign(new Event(`pointer${kind}`), { pointerId: 1, pointerType: art, button: 0, buttons: 1, clientX: x, clientY: y, offsetX: x, offsetY: y }));
  /** Tippt, verrutscht dabei um `dx`, und meldet, was gewählt und geantwortet wurde. */
  const tipp = (x: number, y: number, dx = 0, art = 'touch') => {
    events.length = 0;
    finger('down', x, y, art);
    if (dx) finger('move', x + dx, y, art);
    finger('up', x + dx, y, art);
    return { ref: events.flatMap((e) => (e.kind === 'gewählt' ? [e.ref] : [])).at(-1), answers: events.flatMap((e): { thing: Ref | null; answer: Answer }[] => (e.kind === 'antwort' ? [e] : [])) };
  };
  return { w, port, rig, view, klang, tipp };
};
const vor = (rig: CameraRig, key: string) => {
  const h = houses.find((q) => q.key === key)!;
  rig.jump({ x: h.x, y: h.y + 2, z: h.z, yaw: h.ry, pitch: 0.3, dist: rig.distFor(12) }, true);
  rig.update(1 / 30, true);
  rig.cam.updateMatrixWorld();
  return h;
};
const auf = (rig: CameraRig, x: number, y: number, z: number): [number, number] => {
  const v = new THREE.Vector3(x, y, z).project(rig.cam);
  return [((v.x + 1) / 2) * 844, ((1 - v.y) / 2) * 390];
};

test('Kleine Finger dürfen wackeln, die Maus nur wenig, und Ziehen bleibt Ziehen', () => {
  const { rig, view, tipp } = start(), h = vor(rig, 'h6'), [x, y] = auf(rig, h.x, h.y + 2.6, h.z);
  for (const [dx, art, zählt] of [[0, 'touch', true], [8, 'touch', true], [17, 'touch', true], [25, 'touch', false], [4, 'mouse', true], [12, 'mouse', false]] as const) {
    vor(rig, 'h6');
    assert.equal(tipp(x, y, dx, art).answers.length, zählt ? 1 : 0, `${art} ${dx}`);
    view.order({ kind: 'abwählen' });
  }
});

test('Ein Tipp auf Giebel und Wand trifft das Haus, das man sieht, auch ohne Grafik', () => {
  for (const tiefe of [undefined, () => null, () => Infinity, () => NaN] as (Tiefe | undefined)[]) {
    const { rig, tipp } = start(tiefe), h = vor(rig, 'h6'), s = Math.sin(h.ry), c = Math.cos(h.ry);
    for (const hoch of [2, 2.6, 5]) assert.equal(tipp(...auf(rig, h.x + s * (h.d / 2), h.y + hoch, h.z + c * (h.d / 2))).answers[0]?.thing, 'ort:haus-h6', `${hoch} ${tiefe}`);
  }
});

test('Was näher zu sehen ist als das Gelände, bekommt den Ball dort ab', () => {
  let nah = 10;
  const { w, rig, tipp } = start(() => nah);
  rig.jump({ x: -19.6, y: 2, z: 5, yaw: 0, pitch: 0.42, dist: rig.distFor(12) }, true);
  rig.update(1 / 30, true);
  rig.cam.updateMatrixWorld();
  nah = 19;
  const flug = w.people.fliegt.bind(w.people);
  let ziel: { x: number; y: number; z: number } | null = null;
  w.people.fliegt = (von, nach, t, wen) => { ziel = nach; flug(von, nach, t, wen); };
  const { answers } = tipp(300, 140); // links vom Karussell, das selbst antwortet
  assert.ok(answers[0]?.answer.ok && ziel);
  const e = rig.cam.matrixWorld.elements, o = rig.cam.position, { x, y, z } = ziel as { x: number; y: number; z: number };
  assert.ok(Math.abs((o.x - x) * e[8]! + (o.y - y) * e[9]! + (o.z - z) * e[10]! - 19) < 0.01);
});

test('Der zweite Tipp macht noch einmal Freude: keine Reise, kein Begleiten', () => {
  const { w, port, view } = start();
  const wer = port.people().find((id) => { const b = port.body(id)!; return b.kind === 'mensch' && b.it.visible && b.it.kind !== 'fuchs' && b.it.pose === 'steh'; })!;
  for (const ref of ['ort:haus-h6', 'ort:markt', wer, 'fahrzeug:zug-0', 'fahrzeug:auto-5'] as Ref[]) for (let i = 0; i < 3; i++) {
    view.activate(ref);
    assert.equal(view.mode().kind, 'frei', `${ref} ${i}`);
    assert.equal(view['sel'], ref);
  }
  const b = port.body(wer as PersonId)!;
  assert.ok(b.kind === 'mensch' && b.it.gruss > 0 && b.it.blick!.x === w.viewer.x, 'dreht sich um und winkt');
});

test('Jedes Haus antwortet, und wo niemand ist, jedes Mal anders', () => {
  const { w, port } = start(), arten = new Set<string>();
  for (const h of houses) {
    const id = port.houseAt(h), ask = () => port.ask({ kind: 'klopfen', place: id });
    const a = ask(), art = klopfen(w, h)!.art;
    assert.ok(a.ok && a.text, id);
    arten.add(art);
    const daheim = w.people.list.filter((p) => p.home === h && p.inside);
    assert.equal(art === 'auf', daheim.some((p) => p.awake), id);
    if (!daheim.length) {
      ask();
      assert.notEqual(klopfen(w, h)!.art, art, id);
    }
  }
  assert.ok(arten.size >= 5, [...arten].join());
  for (let i = 0; i < 200; i++) w.step(1 / 30);
  assert.ok(houses.every((h) => !klopfen(w, h)), 'danach ruhen alle');
});

test('Fahrzeuge hupen und fahren weiter, Wichtel winken, im Film antwortet niemand', () => {
  const { w, port, klang } = start(), v = w.traffic.cars.map((c) => c.v);
  for (const [id, ton] of [['fahrzeug:zug-0', 'hupe-dampf'], ['fahrzeug:auto-5', 'hupe-auto']] as [VehicleId, string][]) {
    assert.ok(port.ask({ kind: 'grüßen', who: id }).ok);
    assert.equal(klang.at(-1), ton);
  }
  assert.deepEqual(w.traffic.cars.map((c) => c.v), v);
  const e = w.workshop.elves.find((q) => q.visible && !q.asleep)!;
  assert.ok(port.ask({ kind: 'grüßen', who: port.idOf(e) }).ok);
  assert.ok(e.gruss > 0);
  const film = new World(network.lines[0]!.trains), shown = Object.assign(Object.create(Shown.prototype) as Shown, { own: w });
  Object.defineProperty(shown, 'world', { value: film });
  const fern = new SimPort(shown, { touch: () => assert.fail('Ton'), puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: port.atlas.view });
  for (const who of ['fahrzeug:zug-0', fern.people()[0]!] as (PersonId | VehicleId)[]) assert.equal(fern.ask({ kind: 'grüßen', who }).ok, false);
  assert.equal(fern.ask({ kind: 'klopfen', place: 'ort:haus-h6' as PlaceId }).ok, false);
});

test('Jeder Pinguin auf dem Eis antwortet, wo er in der Schlange auch gerade steht, und die Karte seines Eises zählt ihn mit', () => {
  const { w, port, rig, tipp } = start();
  rig.jump({ x: BERG.at[0], y: 1, z: BERG.at[2], yaw: 0, pitch: 0.35, dist: rig.distFor(12) }, true);
  rig.update(1 / 30, true);
  rig.cam.updateMatrixWorld();
  let getippt = 0;
  for (let t = 0; t < UMLAUF; t += 3) {
    w.time += 3;
    for (const [i, p] of pinguine(w).entries()) {
      const [u, hoch, v] = p.at, [x, z] = amBerg(u, v);
      if (!p.da || hoch < 0.2 || hoch > 3.2) continue;
      assert.equal(tipp(...auf(rig, x, BERG.at[1] + hoch + 0.7, z)).answers[0]?.thing, PINGUINE, `Nr. ${i} nach ${t} s bei ${u.toFixed(1)}, ${hoch.toFixed(1)}, ${v.toFixed(1)}`);
      getippt++;
    }
  }
  assert.ok(getippt > 40, `${getippt}`);
  assert.doesNotMatch(port.place('ort:eis-am-stiel')!.now, /niemand/);
});

test('Wer hinter einer Theke steht, lässt sich antippen, obwohl das Haus der Kamera als voller Klotz gilt', () => {
  const { w, port, rig, tipp } = start();
  w.hour = 13;
  for (let i = 0; i < 300; i++) w.step(1 / 30);
  for (const name of ['Kufenwirtin Kandis', 'Am Fahrkartenschalter', 'Im Zeitungskiosk']) {
    const p = w.people.list.find((q) => q.name === name)!;
    rig.jump({ x: p.x, y: 1.2, z: p.z, yaw: 0, pitch: 0.2, dist: rig.distFor(6) }, true);
    rig.update(1 / 30, true);
    rig.cam.updateMatrixWorld();
    const s = port.spot(port.idOf(p))!;
    assert.equal(tipp(...auf(rig, s.x, s.y, s.z)).ref, port.idOf(p), name);
  }
});
