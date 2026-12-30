// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { AUFTRITTE } from '../src/regions/klemmenau/katzenwarte/auftritte.ts';
import { RUHT } from '../src/regions/klemmenau/katzenwarte/tischgang.ts';
import { zuschauer } from '../src/sim/katzenpublikum.ts';
import { katzen } from '../src/sim/stories/katze.ts';
import { takeSeat } from '../src/ui/shell.ts';
import { SPIELBILDER } from '../src/ui/spiel-bilder.ts';
import { LISTE } from '../src/view/mittendrin/ueberraschungen.ts';
import { spiel } from './ueberraschungen-welt.ts';

test('Jede Kachel startet mittags wie nachts mit einem Tipp, nötigenfalls zur passenden Stunde, und sagt einen Satz dazu', () => {
  for (const stunde of [12, 1]) for (const { bild, läuft, satz } of LISTE) {
    const { w, view, port, run, gesagt, kachel } = spiel(stunde), e = kachel(bild);
    assert.ok(SPIELBILDER[bild] && e.group === 'staunen', bild);
    assert.ok(!e.later || 'hour' in e.later, `${bild} um ${stunde}: ${JSON.stringify(e.later)}`);
    takeSeat(port, view, e);
    run(1);
    assert.ok(läuft(w), `${bild} um ${stunde}`);
    assert.ok(gesagt.some((g) => g.kind === 'antwort' && g.answer.ok && g.answer.text === satz), bild);
    // Die Tafel zeigt, dass es läuft. Gesperrt ist sie dabei nie.
    const f = kachel(bild);
    assert.ok(f.läuft && !f.later, bild);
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

test('Der Chor singt gleich nach dem Tipp, zu jeder Stunde, auch wenn die Kapelle spielt oder die Uhr springt, und geht danach heim', () => {
  for (const stunde of [12, 1, 18]) {
    const { w, view, port, run, kachel } = spiel(stunde), sänger = () => w.people.list.filter((p) => p.visible && p.pose === 'singt' && p.hold === 'noten').length;
    run(4);
    if (stunde === 12) assert.equal(w.market.music, 'bläser');
    takeSeat(port, view, kachel('chor'));
    let t = 0;
    while (w.market.music !== 'chor' && t < 10) run(0.1), t += 0.1;
    assert.ok(t < 4, `um ${stunde} erst nach ${t.toFixed(1)} s`);
    run(1.5);
    assert.ok(sänger() >= 5, `um ${stunde}: ${sänger()}`);
    if (stunde !== 1) continue;
    port.ask({ kind: 'stunde', hour: 10 });
    run(5);
    assert.ok(w.market.music === 'chor' && sänger() === 6, 'ein Sprung der Uhr unterbricht sie nicht');
    run(60);
    assert.ok(!kachel('chor').läuft && sänger() === 0);
  }
  // Im Sturm reißt es erst auf.
  const { w, view, port, run, kachel } = spiel(18);
  port.ask({ kind: 'wetter', weather: 'sturm' });
  run(2);
  takeSeat(port, view, kachel('chor'));
  run(5);
  assert.equal(w.market.music, 'chor');
  // Unterbricht ihn einer, ist das Ständchen aus und die Kachel wieder frei.
  port.ask({ kind: 'wetter', weather: 'sturm' });
  run(4);
  port.ask({ kind: 'wetter', weather: 'klar' });
  run(1);
  port.ask({ kind: 'stunde', hour: 12 });
  run(1);
  assert.ok(!kachel('chor').läuft && w.market.music !== 'chor');
});

test('Singt der Chor nach Spielplan, bringt der Tipp nur hin und stellt keine Uhr', () => {
  const { w, view, port, run, kachel } = spiel(20.3);
  run(5);
  assert.ok(w.market.music === 'chor' && kachel('chor').läuft && !kachel('chor').later);
  takeSeat(port, view, kachel('chor'));
  run(1);
  assert.ok(w.hour > 20.3 && !w.market.ständchen);
  assert.equal(view.zeigtVor, 'chor');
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
