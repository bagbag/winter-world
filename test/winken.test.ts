import './nur-stadt.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { World } from '../src/sim/world.ts';
import { greetOver, newJoints, strike, type Act, type Ctx } from '../src/view/folk/acts.ts';
import { J } from '../src/view/folk/skeleton.ts';

const ctx = (o: Partial<Ctx>): Ctx => ({ time: 5, seed: 0.4, gait: 'eilig', mood: 'ruhig', hold: '', carry: false, step: 0.3, speed: 2, since: 1, spin: 0, ...o });
/** Gelenke vor und mitten im Winken */
const both = (act: Act, o: Partial<Ctx> = {}, leash = false): [Float32Array, Float32Array] => {
  const a = newJoints(), b = newJoints(), c = ctx(o);
  strike(a, act, c);
  strike(b, act, c);
  greetOver(b, c, act, 1, 0.2, 0.5, leash);
  return [a, b];
};
const same = (a: Float32Array, b: Float32Array, k: number): boolean => [0, 1, 2].every((i) => a[k + i] === b[k + i]);

test('Winken nebenbei: nur eine freie Hand geht hoch, sonst nickt er', () => {
  const cases: [Act, Partial<Ctx>, boolean, 'l' | 'r' | null][] = [
    ['steh', {}, false, 'r'], ['geh', {}, false, 'r'], ['sitz', {}, false, 'r'], ['geh', { hold: 'becher' }, false, 'l'], ['renn', { hold: 'koffer' }, false, 'l'],
    ['geh', { hold: 'becher' }, true, null], ['geh', { hold: 'wunschbrief' }, false, null], ['geh', { carry: true }, false, null], ['schuh', { hold: 'koffer' }, false, null], ['schlaf', {}, false, null],
  ];
  for (const [act, o, leash, side] of cases) {
    const [a, b] = both(act, o, leash), what = `${act} ${JSON.stringify(o)}`;
    for (const [s, k] of [['l', J.handLX], ['r', J.handRX]] as const)
      if (s === side) assert.ok(b[k + 1]! > 1, `${what}: Hand ${s} oben`);
      else assert.ok(same(a, b, k), `${what}: Hand ${s} bleibt, wo sie war`);
    if (!side) assert.ok(b[J.nod]! > a[J.nod]!, `${what}: nickt`);
    for (const k of [J.footLX, J.footRX, J.lift]) assert.equal(a[k], b[k], `${what}: der Gang bleibt`);
  }
});

test('Wer nicht zu sehen ist, winkt nicht, und Tiere auch nicht', () => {
  const { people } = new World(), shown = people.list.find((p) => p.visible && p.kind === 'mensch')!, fox = people.list.find((p) => p.kind === 'fuchs')!;
  assert.ok(people.winkt(shown) && shown.gruss > 0);
  fox.visible = true;
  for (const p of [fox, people.list.find((q) => !q.visible)!]) assert.ok(!people.winkt(p) && !p.gruss);
});
