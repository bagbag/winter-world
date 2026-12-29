// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Director, makeShots } from '../src/film.ts';
import { makeRng } from '../src/core/math.ts';
import type { BoardEntry, BoardPicture } from '../src/contract.ts';
import { network } from '../src/regions/network.ts';
import { Session } from '../src/session.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { Events } from '../src/sim/events.ts';
import { World } from '../src/sim/world.ts';
import { bild as leuchtende, wolken } from '../src/sim/sternbilder.ts';
import { stille } from '../src/sim/kirchenstille.ts';
import { baumstand } from '../src/sim/schuettelbaum.ts';
import { versteckspiel } from '../src/sim/versteck.ts';
import { hebel, richtung } from '../src/sim/weiche.ts';
import { takeSeat } from '../src/ui/shell.ts';
import { mitKnopf } from '../src/view/cabin/halteknopf.ts';
import { places } from '../src/view/cabin/places.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import { plantTrees } from '../src/view/nature.ts';
import { heightAt } from '../src/world/layout.ts';
import { plätze } from '../src/view/mittendrin/index.ts';

const ink = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
const canvas = () => Object.assign(new EventTarget(), { setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0 }), width: 1, height: 1, style: {}, getContext: () => ink }) as unknown as HTMLCanvasElement;
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 1280, innerHeight: 720, document: { createElement: canvas }, addEventListener: () => {}, matchMedia: () => ({ matches: true }) });
const { Rolling } = await import('../src/view/rolling/fleet.ts');

const nichts = () => {}, w = new World(network.lines[0]!.trains), shown = new Shown(w), set = citySetting(shown), spot = { x: 384, y: -4, z: 33 }, rolling = new Rolling(w);
const port = new SimPort(shown, { touch: nichts, puff: nichts }, { panel: spot, levers: Array(5).fill(spot), view: set.view });
const rig = new CameraRig(new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), set);
const bild = canvas(), view = new Session(bild, shown, port, rig, new Director(makeShots(), new FilmGuard(set), makeRng(7)), [], { seat: (t, out, sight) => mitKnopf(w, t, rolling.passenger(t, out, sight), nichts, () => ({ ok: true, when: 'sofort' })) ?? rolling.eye(t, out), front: (t, out) => rolling.eye(t, out), both: (t) => rolling.seats(t) });
view.setup({ autoFilm: true, blur: 'dezent' }, false);
let klänge = 0;
Object.assign(places, plätze({ calm: () => false, hoch: () => false, puff: nichts, rider: nichts, funken: nichts, leute: nichts, winkt: nichts, ballon: nichts, schein: nichts, bitte: (a) => port.ask(a), klang: () => { klänge++; }, stimme: nichts, wer: (p) => port.idOf(p), sieht: (a, b) => !set.sight.crowded(a.x, a.y, a.z, 0.4) && set.sight.clear(a.x, a.y, a.z, b.x, b.y, b.z, undefined, 0.88), eile: (bis) => { for (let i = 0; i < 60 && !bis?.(); i++) w.step(1 / 30); } }));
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
const BESUCHE = ['schafe', 'maus', 'glaskugel', 'papierdrache'] as const, besucht = (e: BoardEntry): boolean => BESUCHE.some((p) => p === e.picture);
/** Wo man sich hineinsetzt: beide oberen Reihen ohne die Dinge, vor denen man nur steht */
const plätzeJetzt = (): BoardPicture[] => view.board().filter((e) => (e.group === 'mitfahren' || e.group === 'besuchen') && !besucht(e)).map((e) => e.picture);
const PLÄTZE = plätzeJetzt();
/** Tippt wie die Tafel, und wer woandershin geschickt wird, versucht es später noch einmal. */
const setzt = (p: BoardPicture): void => {
  const e = eintrag(p), got = takeSeat(port, view, e), m = view.mode(), o = got.order;
  assert.equal(got.later && 'why' in got.later ? got.later.why : '', '', p);
  assert.ok(o.kind === 'mitfahren' && m.kind === 'mitfahren' && m.on === o.on, `${p}: ${m.kind}`);
  run(4);
  const danach = view.mode();
  assert.ok(danach.kind === 'mitfahren' && danach.on === o.on, `${p}: nach vier Sekunden ${danach.kind}`);
};

test('Die Tafel zeigt zu jeder Stunde dieselben zwölf Plätze, und wer einen antippt, sitzt dort, notfalls zur passenden Uhrzeit', () => {
  assert.equal(PLÄTZE.length, 12);
  for (const hour of [23, 12]) for (const p of PLÄTZE) {
    uhr(hour);
    assert.deepEqual(plätzeJetzt(), PLÄTZE);
    setzt(p);
  }
});

test('Nachts stellt „Geschenk aussuchen“ die Uhr und führt ans Wunschrad, nicht in die Fabrik', () => {
  uhr(23);
  // Wessen Geschenk noch unterwegs ist, wie hier nach „Päckchen sein“, darf immer hin.
  const { wunsch } = w.workshop, { gift } = wunsch;
  assert.ok(gift && !eintrag('geschenk').later);
  wunsch.gift = null;
  const e = eintrag('geschenk');
  assert.ok(e.later && 'hour' in e.later);
  takeSeat(port, view, e);
  const m = view.mode();
  assert.equal(m.kind === 'mitfahren' && m.on, 'ort:wunschrad');
  wunsch.gift = gift;
});

test('Außerhalb der Zeit nennt der Platz die Stunde, und genau dann ist er offen', () => {
  uhr(23);
  const zu = view.board().filter((e) => e.group !== 'staunen' && e.later && 'hour' in e.later).map((e) => e.picture);
  assert.deepEqual(zu, ['ballon', 'kirche', 'feuer', 'zipper', 'paket', 'begleiten']);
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

/** Was sich in der Welt ändern muss, wenn man dort tippt */
const WIRKT: Readonly<Record<string, () => unknown>> = {
  geschenk: () => `${w.workshop.wunsch.kind} ${klänge}`, schneeball: () => w.people.snowballs.length, baum: () => baumstand(w).nr, weiche: () => hebel(w).nr, fernrohr: () => `${wolken(w).dicht} ${leuchtende(w).an.filter((t) => t >= 0).length}`,
  begleiten: () => w.people.list.reduce((a, p) => a + p.gruss, 0) + w.people.snowballs.length, katze: () => { const s = versteckspiel(w); return s && [s.fund, s.daneben].join(); }, kirche: () => stille(w).nr,
};
const tippt = (dx = 0, dauer = 90, x = innerWidth / 2, y = innerHeight / 2): void => {
  const at = (type: string, wo: number, timeStamp: number) => { const e = new Event(type); for (const [k, v] of Object.entries({ clientX: wo, clientY: y, pointerId: 1, pointerType: 'touch', buttons: 1, timeStamp })) Object.defineProperty(e, k, { value: v }); bild.dispatchEvent(e); };
  at('pointerdown', x, 1000);
  if (dx) at('pointermove', x + dx, 1000 + dauer / 2);
  at('pointerup', x + dx, 1000 + dauer);
};
const hin = (p: BoardPicture): void => {
  takeSeat(port, view, eintrag(p));
  run(0.2);
  // Im Flug setzt ein Tipp sofort hinein.
  if (rig.flying) view.touch();
  // Bis der Schleier offen ist
  for (let i = 0; i < 60; i++) {
    run(0.2);
    if (i > 5 && !(view.update(0).veil > 0.3)) return;
  }
  assert.fail(`${p}: nach zwölf Sekunden noch dunkel`);
};

test('Nach der Ankunft wirkt der erste Tipp in die Bildmitte überall, quer und hochkant, tags und nachts', () => {
  for (const [breit, hoch, stunde] of [[1280, 720, 12], [390, 844, 21]] as const) {
    Object.assign(globalThis, { innerWidth: breit, innerHeight: hoch });
    view.resize();
    for (const p of [...view.board().filter((q) => q.group === 'tun').map((q) => q.picture), 'kirche' as const]) {
      uhr(stunde);
      hin(p);
      const wo = `${p} ${breit}`, vorher = WIRKT[p]!();
      tippt();
      run(0.1);
      assert.notDeepEqual(WIRKT[p]!(), vorher, wo);
    }
  }
});

test('Besuche: Der Finger zeigt auf die Sache, ein Tipp genau dorthin lässt sie antworten, und dann ist er fort', () => {
  // Kommt die Katze, ist die Maus unterwegs, und die Kachel führt nur ans Nest.
  w.events.t.katze = -1;
  w.events.auto = false;
  const da = Object.fromEntries(view.board().map((e) => [e.picture, e.group]));
  assert.deepEqual(BESUCHE.map((p) => da[p]), BESUCHE.map(() => 'besuchen'));
  for (const [breit, hoch, stunde] of [[1280, 720, 12], [390, 844, 21]] as const) {
    Object.assign(globalThis, { innerWidth: breit, innerHeight: hoch });
    view.resize();
    for (const p of BESUCHE) {
      uhr(stunde);
      const o = eintrag(p).order;
      assert.equal(o.kind, 'besuchen', p);
      takeSeat(port, view, eintrag(p));
      for (let i = 0; i < 80 && !view.hint(); i++) run(0.2);
      const rat = view.hint(), wo = `${p} ${breit}`;
      assert.ok(rat?.at && Math.abs(rat.at.x / breit - 0.5) < 0.2 && Math.abs(rat.at.y / hoch - 0.5) < 0.2, `${wo}: ${JSON.stringify(rat)}`);
      const antworten: unknown[] = [], ab = view.on((e) => void (e.kind === 'antwort' && antworten.push(e.thing)));
      tippt(0, 90, rat.at.x, rat.at.y);
      run(0.1);
      ab();
      assert.deepEqual(antworten, [o.kind === 'besuchen' && o.was], wo);
      assert.equal(view.hint(), null, wo);
    }
  }
  Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720 });
  view.resize();
});

test('Beim Besuch zeigt der Finger nur, was ein Tipp dort trifft, und der Knopf führt von überall zur Sache zurück', () => {
  w.events.t.katze = -1;
  uhr(12);
  // Den Drachen sieht man auch von hinten.
  for (const [p, weg] of [['maus', 'gedreht'], ['maus', 'weit weg'], ['maus', 'daneben'], ['papierdrache', 'weit weg'], ['papierdrache', 'daneben']] as const) {
    const wo = `${p} ${weg}`;
    takeSeat(port, view, eintrag(p));
    for (let i = 0; i < 80 && !view.hint(); i++) run(0.2);
    const da = { ...rig.shown };
    if (weg === 'gedreht') rig.turn(Math.PI, 0);
    else if (weg === 'weit weg') rig.jump({ dist: rig.distFor(200) }, true);
    else rig.jump({ x: da.x - 60 }, true);
    run(1.5);
    const rat = view.hint();
    assert.ok(rat?.text, `${wo}: der Knopf bleibt`);
    assert.equal(rat.at, null, wo);
    const antworten: number[] = [], ab = view.on((e) => void (e.kind === 'antwort' && e.thing && antworten.push(Math.hypot(rig.shown.x - da.x, rig.shown.z - da.z))));
    view.touch();
    run(5);
    ab();
    assert.equal(antworten.length, 1, wo);
    assert.ok(antworten[0]! < 1.5 && Math.abs(rig.shown.dist / da.dist - 1) < 0.1, `${wo}: ${antworten[0]}`);
    assert.equal(view.hint(), null, wo);
  }
});

test('Ein kurzes, verwackeltes Tippen gilt, langes Ziehen dreht den Kopf', () => {
  uhr(12);
  hin('baum');
  const { nr } = baumstand(w);
  tippt(14, 400);
  assert.equal(baumstand(w).nr, nr + 1, 'verwackelt');
  run(2);
  tippt(32, 180);
  assert.equal(baumstand(w).nr, nr + 2, 'kurz und schnell');
  run(2);
  tippt(120, 600);
  assert.equal(baumstand(w).nr, nr + 2, 'gezogen');
});

test('Zurück führt über den Ort des Spiels, und noch einmal dorthin, wo man vorher war', () => {
  for (const p of ['schneeball', 'katze', 'weiche', 'kirche'] as const) {
    uhr(12);
    rig.jump({ x: 6, z: 40, dist: 40, yaw: 0.3, pitch: 0.5 }, true);
    run(0.5);
    const vorher = { ...rig.shown };
    hin(p);
    view.order({ kind: 'zurück' });
    run(0.1);
    assert.equal(view.mode().kind, 'frei', p);
    assert.ok(!rig.flying && Math.hypot(rig.shown.x - vorher.x, rig.shown.z - vorher.z) > 5, `${p}: noch am alten Platz`);
    view.order({ kind: 'zurück' });
    run(6);
    for (const k of ['x', 'z', 'dist', 'yaw'] as const) assert.ok(Math.abs(rig.shown[k] - vorher[k]) < 0.5, `${p}: ${k}`);
  }
});

test('Ein Foto von der Tafel zeigt etwas Schönes, stellt sichtbar scharf und führt danach zurück', () => {
  uhr(12);
  rig.jump({ x: 6, z: 40, dist: 90, yaw: 0.3, pitch: 0.5 }, true);
  run(0.5);
  const vorher = { ...rig.shown }, scharf: string[] = [], ab = view.on((e) => void (e.kind === 'scharf' && scharf.push(e.kind)));
  view.order({ kind: 'foto', frozen: false, aperture: 1.4, motiv: true });
  run(1);
  assert.ok(rig.shown.dist < 40, `noch ${rig.shown.dist} weit weg`);
  view.focusAt(innerWidth / 2, innerHeight / 2);
  assert.equal(scharf.length, 1);
  ab();
  view.order({ kind: 'fotoende' });
  run(1);
  for (const k of ['x', 'z', 'dist', 'yaw'] as const) assert.ok(Math.abs(rig.shown[k] - vorher[k]) < 0.5, k);
});

test('Ein Griff an den Hebel legt ihn immer auf die andere Seite, auch wenn vorher der Fahrplan galt', () => {
  uhr(12);
  for (const route of ['auto', 'see', 'stadt'] as const) {
    for (let i = 0; i < 4000 && w.rail.holder(1); i++) w.step(1 / 15);
    w.rail.route = route;
    const vorher = richtung(w);
    assert.ok(port.ask({ kind: 'berühren', thing: 'ding:weiche-bahnhof' }).ok, route);
    assert.notEqual(richtung(w), vorher, route);
  }
  // Auch der Fahrplan lässt sich so wieder einstellen.
  let plan = false;
  for (let i = 0; i < 40 && !plan; i++) {
    run(5);
    if (port.ask({ kind: 'berühren', thing: 'ding:weiche-bahnhof' }).ok) plan = w.rail.route === 'auto';
  }
  assert.ok(plan, 'nie wieder nach Fahrplan');
});

test('Der Halteknopf im Postbus wirkt, und an der Haltestelle ist der Wunsch erledigt', () => {
  uhr(12);
  // Macht der Bus gerade Pause oder endet seine Runde, steigt man in den nächsten.
  const meiner = () => { const m = view.mode(); return w.traffic.cars.find((c) => m.kind === 'mitfahren' && `fahrzeug:auto-${c.id}` === m.on); };
  for (let i = 0; i < 400 && !(meiner()?.tour && meiner()!.tour!.timer < 0 && view.hint()?.at); i++) {
    if (!meiner() && !eintrag('bus').later) takeSeat(port, view, eintrag('bus'));
    run(0.5);
  }
  const bus = meiner()!;
  assert.ok(bus);
  const halt = bus.tour!.stop;
  view.touch();
  assert.equal(bus.tour!.ruf, true);
  // Hinter dem Traktor dauert es bis zur nächsten Haltestelle über drei Minuten.
  for (let i = 0; i < 700 && bus.tour?.stop === halt; i++) run(0.5);
  assert.ok(!bus.tour?.ruf);
});

test('Hört eine Fahrt von selbst auf, sagt die Welt es, wer selbst aussteigt, bekommt nichts gesagt', () => {
  let ende = 0;
  const ab = view.on((e) => void (e.kind === 'angekommen' && ende++));
  uhr(12);
  hin('gondel');
  view.order({ kind: 'zurück' });
  run(1);
  assert.equal(ende, 0);
  // Ein Stromausfall wäre ein anderer Fall.
  w.power.failed.fill(false);
  run(3);
  hin('gondel');
  for (let i = 0; i < 200 && view.mode().kind === 'mitfahren'; i++) run(1);
  assert.equal(ende, 1);
  ab();
});

test('Eine Weiche, die ein Zug schon für sich hat, lässt sich nicht stellen', () => {
  for (let i = 0; i < 4000 && !w.rail.holder(1); i++) w.step(1 / 15);
  const { route } = w.rail, a = port.ask({ kind: 'berühren', thing: 'ding:weiche-bahnhof' });
  assert.equal(a.ok, false);
  assert.equal(w.rail.route, route);
});

test('Der Rat verschwindet nach dem ersten gelungenen Tipp, kommt nach langer Pause wieder und zeigt auf die Sache', () => {
  // Käme die Katze von selbst zu Besuch, gäbe es nichts zu suchen.
  w.events.t.katze = -1;
  w.events.auto = false;
  for (const p of [...view.board().filter((q) => q.group === 'tun').map((q) => q.picture), 'kirche' as const]) {
    uhr(12);
    hin(p);
    const rat = view.hint();
    assert.ok(rat?.due && rat.text, p);
    // Die Katze ist versteckt: Wo sie sitzt, verrät niemand.
    if (p !== 'katze') assert.ok(rat.at && Math.abs(rat.at.x / innerWidth - 0.5) < 0.35 && Math.abs(rat.at.y / innerHeight - 0.5) < 0.35, `${p}: ${JSON.stringify(rat.at)}`);
    if (p !== 'baum') continue;
    view.touch();
    assert.equal(view.hint()?.due, false, p);
    run(27);
    assert.equal(view.hint()?.due, true, p);
  }
});

test('Der Ballon steht früh und abends auf dem Boden, hebt ohne Sprung ab, und seiner Bahn steht kein Baum im Weg', () => {
  const höhe = (h: number) => { const o = Events.balloon(h); return o.y - heightAt(o.x, o.z); };
  for (const h of [0, 7.6, 8.1, 16.9, 17.3, 23]) assert.ok(Math.abs(höhe(h) - 0.05) < 0.01, `${h}: ${höhe(h)}`);
  assert.deepEqual([7, 8.15, 16.85, 18].map((h) => Events.balloon(h).prall), [0, 1, 1, 0]);
  for (let h = 7; h < 18; h += 0.01) assert.ok(Math.abs(Events.balloon(h + 0.01).y - Events.balloon(h).y) < 0.7, `${h}`);
  const o = Events.balloon(8.2);
  assert.ok(plantTrees().every((t) => Math.hypot(t.x - o.x, t.z - o.z) > 4));
});
