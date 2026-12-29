import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { KEKSKRÜMEL, MAUSWEG, gaben, runde } from '../src/regions/harzmeer/kante/keks.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { AUFTRITTE, BLINZELT } from '../src/regions/klemmenau/katzenwarte/auftritte.ts';
import { BESUCH } from '../src/regions/klemmenau/katzenwarte/haltungen.ts';
import { mausAmKeks, mausAmPult, mausImNest } from '../src/sim/maus.ts';
import { katzen } from '../src/sim/stories/katze.ts';
import { ANTWORT, gekitzelt } from '../src/regions/harzmeer/kante/mausfilm.ts';
import { World } from '../src/sim/world.ts';
import { mit } from './stories-welt.ts';

const DT = 0.05;
const besuch = (w: World): { lagen: string[]; seit: number[]; nest: number; fortVor: number } => {
  w.hour = 18;
  assert.ok(w.events.trigger('katze'));
  const lagen: string[] = [], seit: number[] = [], beginn = w.time;
  let nest = 1, fortVor = -1;
  while (w.events.t.katze! >= 0) {
    const m = mausAmPult(w);
    if (m.lage !== lagen.at(-1)) {
      lagen.push(m.lage);
      seit.push(m.seit - beginn);
      if (lagen.includes('huscht') && m.lage === 'fort') fortVor = w.events.t.katze!;
    }
    // An zwei Orten zugleich ist sie nie.
    if (m.lage !== 'fort') assert.equal(mausImNest(w), 0);
    nest = Math.min(nest, mausImNest(w));
    w.time += DT;
    w.events.step(DT);
  }
  return { lagen, seit, nest, fortVor };
};

test('Beim ersten Besuch lugt die Maus hervor und ist fort, ehe die Pfote den Schalter trifft', () => {
  const w = new World(), { lagen, seit, nest, fortVor } = besuch(w);
  assert.deepEqual(lagen, ['fort', 'da', 'huscht', 'fort']);
  assert.ok(Math.abs(seit[1]! - 9) < 0.1 && Math.abs(seit[2]! - 15) < 0.1, String(seit));
  assert.ok(fortVor < BESUCH.abwehr.schreck - 1);
  assert.equal(nest, 0);
  assert.equal(mausImNest(w), 1, 'danach liegt sie wieder im Nest');
});

test('Bei den späteren Besuchen bleibt sie im Nest', () => {
  const { lagen, nest } = besuch(mit(new World(), 'angebot', { dose: 1 }, katzen));
  assert.deepEqual(lagen, ['fort']);
  assert.equal(nest, 1);
});

test('Am Keks knabbert sie, solange die Katze schläft, hält still, wenn diese blinzelt, und liegt danach wieder im Nest', () => {
  const w = new World(), lagen: string[] = [];
  assert.ok(w.events.zeigt('keks'));
  while (w.events.auftritt) {
    const { lage } = mausAmKeks(w), { t } = w.events.auftritt;
    if (lage !== lagen.at(-1)) lagen.push(lage);
    if (lage !== 'fort') assert.equal(mausImNest(w), 0);
    if (t > BLINZELT[0] + 0.1 && t < BLINZELT[1]) assert.equal(lage, 'starr');
    if (lage === 'knabbert') assert.ok(AUFTRITTE.keks.stand(t).haltung.miene[0] > 0.9, `Augen zu bei ${t}`);
    w.time += DT;
    w.events.step(DT);
  }
  assert.deepEqual(lagen, ['fort', 'knabbert', 'starr', 'knabbert', 'geht', 'fort']);
  assert.equal(mausImNest(w), 1);
});

test('Ein Tipp auf den Keks holt sie aus dem Nest: Sie bringt je Runde einen Krümel, der Turm wächst bis drei', () => {
  const w = new World(), g = griffe.get(KEKSKRÜMEL)!, tipp = () => fassAn(w, KEKSKRÜMEL, { x: 0, y: 0, z: 0 }, g), sätze: string[] = [];
  assert.equal(gaben(w), 0);
  for (let nr = 1; nr <= 4; nr++) {
    sätze.push(tipp());
    for (let i = 0; i < 4; i++) { w.time += 0.4; tipp(); }
    assert.equal(runde(w)!.nr, nr);
    assert.equal(runde(w)!.brüche.length, 3, 'mehr gibt der Keks in einer Runde nicht her');
    w.time += 3;
    assert.equal(mausImNest(w), 0, 'an zwei Orten zugleich ist sie nie');
    w.time += MAUSWEG.dauer;
    assert.equal(runde(w), null);
    assert.equal(mausImNest(w), 1);
    assert.equal(gaben(w), Math.min(3, nr));
  }
  assert.equal(new Set(sätze).size, 3);
});

test('Kommt die Katze, lässt sich vom Keks nichts abbrechen', () => {
  const w = new World(), g = griffe.get(KEKSKRÜMEL)!;
  assert.equal(g.nein!(w), null);
  assert.ok(w.events.zeigt('keks'));
  assert.equal(typeof g.nein!(w), 'string');
  const abends = new World();
  abends.hour = 18;
  assert.ok(abends.events.trigger('katze'));
  assert.equal(typeof g.nein!(abends), 'string');
});

test('Wer die Maus kitzelt, sieht es: Sie hebt den Kopf, kichert, niest oder versteckt sich, und danach schläft sie weiter', () => {
  const bei = (mal: number, ruhig = false) => Array.from({ length: 60 }, (_, i) => gekitzelt(mal, i / 10, ruhig)!);
  for (const mal of [1, 2, 3, 4]) {
    assert.ok(bei(mal).some((h) => h.hoch > 0.3 && h.vor > 0.3 && h.auge === 'offen'), `Tipp ${mal}: sie schaut einen an`);
    assert.ok(bei(mal).some((h) => h.maul > 0.4), `Tipp ${mal}: der Mund geht auf`);
    assert.equal(gekitzelt(mal, ANTWORT + 0.1), null);
  }
  assert.ok(bei(3).some((h) => h.versteckt));
  const zittern = (ruhig: boolean) => Math.max(...bei(1, ruhig).map((h) => Math.abs(h.zittert)));
  assert.ok(zittern(true) < zittern(false) * 0.5, 'in ruhiger Darstellung wackelt weniger');
  assert.equal(gekitzelt(0, Infinity), null);
});
