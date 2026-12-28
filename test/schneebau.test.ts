import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { FERTIG, NIEST, bau, glocke, haufen, häuschen, landet, nochEinen, pfosten } from '../src/sim/schneebau.ts';
import { World } from '../src/sim/world.ts';

const treffer = (w: World, n: number): void => { for (let i = 0; i < n; i++) landet(w, haufen()); };
const neu = (raw: unknown): World => {
  const w = new World(), s = read(JSON.parse(JSON.stringify(raw)));
  assert.ok(s);
  restore(w, s);
  return w;
};

test('Jeder Schneeball lässt ihn wachsen, knapp daneben zählt mit, weit daneben schadet nicht', () => {
  const w = new World(), h = haufen();
  assert.equal(landet(w, { ...h, x: h.x + 0.9 }), 'wächst');
  assert.equal(landet(w, { ...h, x: h.x + 3 }), null);
  assert.equal(bau(w).n, 1);
  treffer(w, FERTIG - 2);
  assert.equal(landet(w, h), 'fertig');
  assert.equal(landet(w, h), 'wackelt');
  assert.equal(bau(w).n, FERTIG);
});

test('Er bleibt stehen, niest irgendwann und liegt als Haufen da; der nächste sieht anders aus', () => {
  const w = new World();
  treffer(w, FERTIG);
  w.time += 200;
  assert.deepEqual([bau(w).n, bau(w).nr], [FERTIG, 0]);
  while (bau(w).niest < 0) w.time += 1;
  assert.equal(landet(w, haufen()), null, 'beim Niesen fliegt nichts dazwischen');
  w.time += NIEST + 1;
  assert.deepEqual([bau(w).n, bau(w).nr], [0, 1]);
  assert.equal(landet(w, haufen()), 'wächst');
});

test('„Noch einen!“ geht erst, wenn er ganz fertig ist, und macht gleich Platz; Weiterwerfen löst es nie aus', () => {
  const w = new World();
  treffer(w, 3);
  assert.equal(nochEinen(w), false, 'halb gebaut');
  treffer(w, FERTIG - 3);
  assert.equal(nochEinen(w), false, 'Möhre und Hut fehlen noch');
  w.time += 10;
  treffer(w, 20);
  assert.deepEqual([bau(w).n, bau(w).niest], [FERTIG, -1]);
  assert.equal(nochEinen(w), true);
  assert.equal(nochEinen(w), false, 'er niest schon');
  assert.ok(bau(w).niest >= 0);
  w.time += NIEST + 0.1;
  assert.deepEqual([bau(w).n, bau(w).nr, landet(w, haufen())], [0, 1, 'wächst']);
});

test('Glocke und Häuschen: Der Schnee rutscht einmal, dann muss neuer fallen', () => {
  const w = new World();
  assert.equal(landet(w, glocke()), 'glocke');
  assert.equal(landet(w, häuschen()), 'dach');
  w.time += 2;
  assert.deepEqual([landet(w, häuschen()), pfosten(w).kopf, pfosten(w).dach], ['eis', 1, 0]);
  w.time += 20;
  assert.deepEqual([landet(w, häuschen()), bau(w).n], ['dach', 0]);
});

test('Ein angefangener und ein fertiger überleben das Neuladen, Unsinn nicht', () => {
  const w = new World();
  assert.equal('bau' in snapshot(w), false, 'ohne Schneeball steht nichts im Stand');
  treffer(w, 3);
  assert.equal(bau(neu(snapshot(w))).n, 3);
  treffer(w, FERTIG - 3);
  w.time += 100;
  const v = neu(snapshot(w));
  assert.ok(Math.abs(bau(v).da - 100) < 0.01);
  for (const kaputt of [7, null, [], { n: 99, nr: 0 }, { n: 7, nr: 0 }, { n: 3, nr: 0, da: 5 }, { n: 1.5, nr: 0 }, { n: 7, nr: 0, da: 'x' }]) assert.equal(bau(neu({ ...snapshot(w), bau: kaputt })).n, 0);
});
