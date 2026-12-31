import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { PersonId, Ref, Target, VehicleId } from '../src/contract.ts';
import { makeRng } from '../src/core/math.ts';
import { Director, makeShots } from '../src/film.ts';
import { network } from '../src/regions/network.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { lage, tippt } from '../src/sim/streichholz.ts';
import { World } from '../src/sim/world.ts';
import { places } from '../src/view/cabin/places.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import { hölzer } from '../src/world/wald.ts';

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

test('Wer im Rundgang jemanden antippt, behält ihn im Blick: Die Kamera hält an', () => {
  const { rig, view, run } = start();
  run(4);
  assert.equal(view.mode().kind, 'film');
  view.activate('boden');
  assert.equal(view.mode().kind, 'frei', 'auch ein Tipp auf den Boden hält ihn an');
  view.order({ kind: 'film' });
  run(1);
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

test('Ein Spiel beginnt mit dem Flug dorthin: Sein Platz läuft erst nach der Landung, ein Tipp kürzt ab, Zurück bricht ab', () => {
  const vorher = places['ort:kirche'];
  const offen: number[] = [];
  places['ort:kirche'] = () => (offen.push(1), (_, out) => Object.assign(out, { x: 0, y: 5, z: 0, heading: 0, pitch: 0 }));
  const los = () => {
    const q = start();
    q.wait(1);
    q.view.order({ kind: 'frei' });
    q.rig.jump({ x: 260, z: 0, dist: 60 }, true);
    q.wait(1);
    offen.length = 0;
    q.view.order({ kind: 'mitfahren', on: 'ort:kirche', who: null });
    assert.equal(q.view.mode().kind, 'mitfahren');
    q.wait(0.5);
    assert.ok(q.rig.flying && !offen.length, 'noch unterwegs');
    return q;
  };
  try {
    los().wait(6);
    assert.equal(offen.length, 1, 'gelandet');
    los().view.touch();
    assert.equal(offen.length, 1, 'ein Tipp setzt sofort hinein');
    const { view, rig, wait } = los();
    view.order({ kind: 'zurück' });
    wait(6);
    assert.ok(view.mode().kind === 'frei' && !rig.flying && !offen.length, 'abgebrochen');
  } finally {
    if (vorher) places['ort:kirche'] = vorher;
    else delete places['ort:kirche'];
  }
});

test('Der Rundgang fliegt von dort los, wo man hinschaut, ohne Sprung', () => {
  const { rig, film, view, wait } = start();
  /** Wohin die Kamera im nächsten Bild springt */
  const ruck = (): number => {
    const { position: p } = rig.cam, was = p.clone();
    view.update(1 / 60);
    return p.distanceTo(was);
  };
  wait(1);
  view.order({ kind: 'frei' });
  rig.jump({ x: 260, z: 0, dist: 60 }, true);
  wait(1);
  view.order({ kind: 'film' });
  assert.ok(ruck() < 0.5);
  assert.equal(film.at, 'klemmenau');

  view.order({ kind: 'frei' });
  rig.jump({ x: -240, z: 0, dist: 60 }, true);
  view.order({ kind: 'abwählen' });
  wait(70);
  assert.equal(view.mode().kind, 'frei');
  for (let i = 0; i < 20 && view.mode().kind === 'frei'; i++) wait(0.5);
  assert.equal(view.mode().kind, 'film');
  assert.equal(film.at, 'streichholzwald', 'auch wenn er von selbst übernimmt');

  let ref: Ref | null = null;
  view.on((e) => { if (e.kind === 'gewählt') ref = e.ref; });
  view.order({ kind: 'reisen', to: 'ort:kirche' });
  assert.equal(ref, 'ort:kirche');
  wait(4);
  view.order({ kind: 'film' });
  assert.equal(ref, null, 'keine Fahrkarte liegt im Bild');
  assert.ok(ruck() < 0.5);
});

test('Hinter dem Startbild steht der Rundgang still, danach geht er von genau dort weiter', () => {
  const { rig, film, view, wait } = start();
  // Auch der Schlitten ruft die Kamera nicht weg, solange die Karte davor steht.
  w.events.trigger('schlitten');
  wait(40);
  const at = rig.cam.position.clone(), { shot } = film;
  assert.ok(shot.erste && !film.flying);
  view.order({ kind: 'film' });
  view.update(1 / 60);
  assert.equal(film.shot, shot);
  assert.ok(rig.cam.position.distanceTo(at) < 0.1);
  wait(20);
  assert.ok(film.flying || film.shot !== shot, 'geht weiter');
  // Wer eingreift, steht genau da, wo die Kamera gerade war, auch dicht vor einer Bude.
  for (let i = 0; i < 40; i++) {
    view.order({ kind: 'film' });
    wait(0.7);
    const da = rig.cam.position.clone();
    view.order({ kind: 'frei' });
    view.update(1 / 60);
    assert.ok(rig.cam.position.distanceTo(da) < 0.5, `rückt beim Anhalten um ${rig.cam.position.distanceTo(da).toFixed(2)}`);
  }
});

test('Der Schlitten wartet hinter dem Startbild, und nach dem Tippen kommt die Kamera zum Laden rechtzeitig', () => {
  const { film, view, run } = start(), santa = w.weihnachtsmann;
  w.events.trigger('schlitten');
  run(40);
  assert.ok(santa.t < santa.fahrt!.laden.von - 10, `ist schon bei ${santa.t.toFixed(1)} s`);
  view.order({ kind: 'film' });
  for (let i = 0; i < 40 && (film.flying || film.shot.id !== 'schlitten'); i++) run(1);
  assert.equal(film.shot.id, 'schlitten');
  assert.ok(santa.t < santa.fahrt!.laden.bis - 6, `kommt erst bei ${santa.t.toFixed(1)} s an`);
});

test('Wer den Rundgang anhält, behält das Bild: kein Ruck, und vor einem Schauraum bleibt der Blick darin', () => {
  for (const shot of ['markt-gasse', 'gips-kanne', 'wolle-ritsch', 'strom-taktgeber', 'meer-maus', 'meer-hafen', 'werkstatt', 'werkstatt-band']) {
    const { rig, film, view, wait } = start();
    view.insets({ top: 0, right: 0, bottom: 110, left: 0 });
    view.order({ kind: 'film' });
    film.cut(w, { shot });
    wait(6);
    assert.equal(film.shot.id, shot);
    const da = rig.cam.position.clone();
    view.order({ kind: 'frei' });
    view.update(1 / 60);
    assert.ok(rig.cam.position.distanceTo(da) < 0.5, `${shot}: rückt um ${rig.cam.position.distanceTo(da).toFixed(2)}`);
    // Die Leiste unten verdeckt der freien Kamera einen Streifen. Trotzdem rückt das Bild nicht.
    const neigung = rig.now.pitch, mitte = rig.cam.view?.enabled ? rig.cam.view.offsetY : 0;
    for (let i = 0; i < 120; i++) view.update(1 / 60);
    assert.ok(Math.abs((rig.cam.view?.enabled ? rig.cam.view.offsetY : 0) - mitte) < 1, `${shot}: rückt im Bild`);
    assert.ok(Math.abs(rig.now.pitch - neigung) < 0.02, `${shot}: neigt sich`);
    assert.ok(rig.cam.position.distanceTo(da) < 1, `${shot}: gleitet um ${rig.cam.position.distanceTo(da).toFixed(2)} weg`);
  }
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

test('Wer im Film hierbleibt, steht danach vor einem Ort und nicht vor einer leeren Fläche', () => {
  // Die Katze sitzt neben dem Tisch, die Maus im Regal, beide gibt es in der eigenen Welt dort nicht.
  for (const chapter of ['hatschi/1', 'hatschi/4', 'hügel/3']) {
    const { view, rig, wait } = start();
    view.order({ kind: 'folge', chapter });
    for (let i = 0; i < 4000 && !view['erzähler']['ablauf']?.bild; i++) view.update(1 / 30);
    for (let i = 0; i < 60; i++) view.update(1 / 30);
    view.order({ kind: 'folge-ende', stay: true });
    wait(3);
    assert.equal(view.mode().kind, 'frei');
    const im = port.atlas.places.filter((p) => p.rank < 3 && rig.cam.position.distanceTo(new THREE.Vector3(p.at.x, p.at.y, p.at.z)) < 110 && view.onScreen(p.id)?.edge === false);
    assert.ok(im.length > 0, chapter);
  }
});

test('Weiter: Der Rundgang läuft weiter, auch nach drei schnellen Tipps', () => {
  const { film, view, run } = start();
  view.order({ kind: 'film' });
  run(1);
  for (let n = 0; n < 3; n++) view.order({ kind: 'weiter' }), run(0.4);
  run(1);
  assert.equal(view.mode().kind, 'film');
  assert.ok(film.flying, 'unterwegs');
});

/** Der Rundgang läuft, und jemand tippt etwas an. */
const angetippt = (was: Target = 'ort:markt') => {
  const q = start();
  q.view.order({ kind: 'film' });
  q.run(1);
  q.view.activate(was);
  let ref: Ref | null = was.startsWith('ort:') ? (was as Ref) : null;
  q.view.on((e) => { if (e.kind === 'gewählt') ref = e.ref; });
  return { ...q, gewählt: () => ref };
};

test('Nach einem Tipp wartet der Rundgang: Die Kamera steht, jeder weitere Tipp zählt neu, dann fliegt er ohne die Karte weiter', () => {
  const { rig, view, wait, gewählt } = angetippt(), at = rig.cam.position.clone(), art = () => view.mode().kind;
  assert.ok(view.tour && art() === 'frei');
  wait(20);
  view.activate('person:eilig' as PersonId);
  wait(20);
  // Am Handy geht die Karte von selbst. Das beendet das Warten nicht und verlängert es nicht.
  view.order({ kind: 'abwählen' });
  view.activate('ort:kirche');
  wait(15);
  view.busy(false); // Jemand tippt auf der Karte oder in der Leiste.
  wait(19);
  assert.ok(view.tour && art() === 'frei' && gewählt() === 'ort:kirche');
  assert.ok(rig.cam.position.distanceTo(at) < 1, 'steht');
  view.order({ kind: 'abwählen' });
  wait(3);
  assert.equal(art(), 'film');
  const zu = angetippt();
  zu.wait(26);
  assert.ok(zu.view.mode().kind === 'film' && zu.gewählt() === null, 'die Karte geht mit');
});

test('Wer übernimmt, stellt den Rundgang ab: Erst nach langer Ruhe kommt er wieder, auch wenn noch eine Karte daliegt', () => {
  const wege: Record<string, (q: ReturnType<typeof angetippt>) => void> = {
    ziehen: ({ rig }) => rig.pan(5, 0), zoomen: ({ rig }) => rig.zoom(0.9), drehen: ({ rig }) => rig.turn(0.1, 0), Taste: ({ view }) => view.order({ kind: 'frei' }),
    'Mehr oder eine Fläche': ({ view }) => (view.busy(true), view.busy(false)),
  };
  for (const [name, tut] of Object.entries(wege)) {
    const q = angetippt();
    tut(q);
    assert.equal(q.view.tour, false, name);
    q.wait(70);
    assert.ok(q.view.mode().kind === 'frei' && q.gewählt(), name);
    q.wait(6);
    assert.ok(q.view.mode().kind === 'film' && !q.gewählt(), name);
  }
  for (const o of [{ kind: 'reisen', to: 'ort:kirche' }, { kind: 'begleiten', who: 'fahrzeug:zug-0' }, { kind: 'foto', frozen: false, aperture: 0 }] as const) {
    const { view } = angetippt();
    view.order(o);
    assert.equal(view.tour, false, o.kind);
  }
});

test('Solange ein Finger aufliegt, fliegt er nicht los, weder beim Warten noch nach langer Ruhe', () => {
  for (const zieht of [false, true]) {
    const { rig, view, wait } = angetippt();
    rig.grab(true);
    if (zieht) rig.pan(5, 0);
    wait(100);
    assert.equal(view.mode().kind, 'frei');
    rig.grab(false);
    wait(80);
    assert.equal(view.mode().kind, 'film');
  }
});

test('Fliegt er nicht von selbst weiter, sagt er das auch: abgeschaltet, ruhige Darstellung, etwas ist offen. Weiter geht trotzdem', () => {
  for (const [name, stellt] of [['aus', (v) => v.setup({ autoFilm: false, blur: 'dezent' }, false)], ['ruhig', (v) => v.setup({ autoFilm: true, blur: 'dezent' }, true)], ['offen', (v) => v.busy(true)]] as [string, (v: Session) => void][]) {
    const { view, run, wait } = start();
    stellt(view);
    view.order({ kind: 'film' });
    run(1);
    view.activate('ort:markt');
    assert.equal(view.tour, false, name);
    wait(200);
    assert.equal(view.mode().kind, 'frei', name);
    view.order({ kind: 'weiter' });
    assert.ok(view.tour && view.mode().kind === 'film', name);
  }
});

test('Wird die Darstellung ruhig, während er wartet, ist der Rundgang aus', () => {
  const { view, wait } = angetippt();
  assert.equal(view.tour, true);
  view.setup({ autoFilm: true, blur: 'dezent' }, true);
  assert.equal(view.tour, false);
  wait(200);
  assert.equal(view.mode().kind, 'frei');
});

test('Weiter aus der freien Ansicht und beim Begleiten: Er fliegt sofort los und läuft dann. Auf einem Platz geschieht nichts', () => {
  for (const wie of ['frei', 'begleiten'] as const) {
    const { rig, film, view, run, wait } = start();
    wait(1);
    view.order(wie === 'frei' ? { kind: 'frei' } : { kind: 'begleiten', who: 'fahrzeug:zug-0' });
    run(4);
    const da = rig.cam.position.clone();
    view.order({ kind: 'weiter' });
    view.update(1 / 60);
    assert.ok(rig.cam.position.distanceTo(da) < 0.5, `${wie}: springt`);
    run(3);
    assert.ok(film.flying, `${wie}: unterwegs`);
    run(40);
    assert.equal(view.mode().kind, 'film', wie);
  }
  const { view } = start();
  view.order({ kind: 'mitfahren', on: 'fahrzeug:zug-0', who: null });
  view.order({ kind: 'weiter' });
  assert.equal(view.mode().kind, 'mitfahren');
});

test('Solange im Bild ein Streichholz brennt, wartet der Rundgang, aber nicht endlos', () => {
  const { view, film, rig, run } = start(), i = hölzer().findIndex((h) => !h.mütze), h = hölzer()[i]!;
  view.order({ kind: 'film' });
  film.cut(w, { region: 'streichholzwald' });
  run(1);
  view.activate('boden');
  // Die Kamera steht davor, der Rundgang wartet.
  rig.jump({ x: h.x, z: h.z, dist: 25 }, true);
  for (let n = 0; n < 3; n++) tippt(w, i);
  assert.equal(lage(w, i).stufe, 3);
  run(40);
  assert.ok(view.tour && view.mode().kind === 'frei');
  run(115);
  assert.equal(view.mode().kind, 'film');
});
