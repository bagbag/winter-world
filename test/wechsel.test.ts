// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WorldEvent } from '../src/contract.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { snapshot } from '../src/sim/save.ts';
import { eigene, fremde, lage } from './wechsel-welt.ts';

const SPOT = { x: 0, y: 0, z: 0 };
const port = (s: Shown): SimPort => new SimPort(s, { touch: () => {}, puff: () => {} }, { panel: SPOT, levers: Array.from({ length: 5 }, () => SPOT), view: { min: 3, max: 166 } });
const spiele = (s: Shown, p: SimPort, sec: number): void => {
  for (let i = 0; i < sec * 50; i++) {
    p.tick();
    s.advance(1 / 50);
  }
};

test('Während eine andere Welt läuft, steht die eigene still; danach geht sie weiter, als wäre nichts gewesen', () => {
  const a = new Shown(eigene().finish()), b = new Shown(eigene().finish()), pa = port(a), pb = port(b);
  pa.open();
  pb.open();
  spiele(a, pa, 4);
  spiele(b, pb, 4);
  const vorher = lage(a.own), gemerkt = JSON.stringify(pa.kept()), stand = { ...snapshot(a.own), at: 0 }, ids = pa.people(), uhr = pa.clock();
  assert.deepEqual(vorher, lage(b.own));

  const film = fremde().finish(), gehört: WorldEvent[] = [];
  a.show(film);
  pa.on((e) => gehört.push(e));
  assert.equal(a.world, film);
  spiele(a, pa, 10);
  film.emit('zeitung', 3);
  assert.ok(!gehört.some((e) => e.kind === 'zeitung' || e.kind === 'geschichte'), 'aus einer fremden Welt kommt nichts ins Heft');
  assert.equal(pa.clock().day, 3);
  assert.deepEqual(pa.people(), ids, 'in jeder Welt dieselben Kennungen');
  assert.equal(pa.body(pa.idOf(film.people.eilig))!.it, film.people.eilig);
  assert.ok(gehört.some((e) => e.kind === 'griff' && e.position === 'aus'), 'der Stromausfall der gezeigten Welt kommt an');
  // Was jemand jetzt speichert, ist die eigene Welt.
  assert.equal(pa.ask({ kind: 'berühren', thing: 'ding:weiche-bahnhof', position: 'see' }).ok, false, 'im Film lässt sich nichts verstellen');
  assert.equal(film.rail.route, 'auto');
  film.rail.route = 'see';
  assert.equal(JSON.stringify(pa.kept()), gemerkt);
  assert.deepEqual({ ...snapshot(a.own), at: 0 }, stand);
  assert.deepEqual(lage(a.own), vorher);

  gehört.length = 0;
  a.show(a.own);
  assert.deepEqual(pa.clock(), uhr);
  pa.tick();
  assert.deepEqual(gehört, [], 'Rückkehr ist keine Neuigkeit');
  a.advance(1 / 50);
  pb.tick();
  b.advance(1 / 50);
  spiele(a, pa, 25);
  spiele(b, pb, 25);
  assert.deepEqual(lage(a.own), lage(b.own));
  assert.equal(JSON.stringify(pa.kept()), JSON.stringify(pb.kept()));
});

test('Ein Vorlauf in Portionen, während eine andere Welt läuft, ergibt dieselbe Welt wie an einem Stück', () => {
  const s = new Shown(eigene().finish()), v = fremde();
  let bilder = 0;
  assert.equal(v.work(3), false, 'das Anlegen hat ein Bild für sich');
  while (!v.work(3)) {
    s.advance(1 / 60);
    bilder++;
  }
  assert.ok(bilder > 5, `${bilder} Bilder`);
  assert.deepEqual(lage(v.finish()), lage(fremde().finish()));
});

test('Eine fremde Welt läuft bei jeder Bildrate gleich ab, und der Haken kann sie mitten im Bild verlassen', () => {
  const lauf = (rate: number): [unknown, number] => {
    const s = new Shown(eigene().finish()), w = fremde().finish(), bis = w.time + 3;
    let rufe = 0, ende: unknown = null;
    s.show(w, (q) => {
      rufe++;
      if (q.time < bis) return;
      ende = lage(q);
      s.show(s.own);
    });
    for (let i = 0; i < 10 * rate && s.world === w; i++) s.advance(1 / rate);
    assert.equal(s.world, s.own);
    assert.deepEqual(lage(w), ende, 'nach dem Verlassen kein Schritt mehr');
    return [ende, rufe];
  };
  assert.deepEqual(lauf(60), lauf(23));
});
