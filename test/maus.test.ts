import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AUFTRITTE, BLINZELT } from '../src/regions/klemmenau/katzenwarte/auftritte.ts';
import { BESUCH } from '../src/regions/klemmenau/katzenwarte/haltungen.ts';
import { mausAmKeks, mausAmPult, mausImNest } from '../src/sim/maus.ts';
import { katzen } from '../src/sim/stories/katze.ts';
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
