// Rechenzeit: 25 s
import './nur-stadt.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { jetzt } from '../src/regions/all-jetzt.ts';
import { Shown } from '../src/shown.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { SimPort } from '../src/sim/port.ts';
import { STEP, World } from '../src/sim/world.ts';
import { FARBTOPF, RAD } from '../src/sim/wunsch.ts';
import { TOYS } from '../src/sim/workshop.ts';

const at = { x: 0, y: 0, z: 0 };
const run = (w: World, sec: number, je?: () => void): void => {
  for (let i = 0; i < sec / STEP; i++) w.step(STEP), je?.();
};

test('Mein Geschenk: was das Rad zeigt, kommt an, und nur eines zugleich', { timeout: 120_000 }, () => {
  const w = new World(), { wunsch } = w.workshop, rad = griffe.get(RAD)!;
  w.hour = 9;
  run(w, 5);
  assert.equal(wunsch.gift, null, 'ohne Tipp kein Geschenk');
  // Dreimal schnell weiterdrehen, auch zweimal zwischen zwei Schritten der Welt
  fassAn(w, RAD, at, rad), fassAn(w, RAD, at, rad);
  run(w, 1);
  fassAn(w, RAD, at, rad), fassAn(w, FARBTOPF, at, griffe.get(FARBTOPF)!);
  const { kind, hue } = wunsch;
  assert.equal(kind, TOYS[3]);
  run(w, 1);
  assert.equal(wunsch.gift, null, 'erst wenn das Rad steht');
  run(w, 8);
  const p = wunsch.gift!;
  assert.deepEqual([p.kind, p.hue], [kind, hue]);
  assert.ok(rad.nein!(w), 'solange eines unterwegs ist, dreht sich das Rad nicht');
  let sec = 0;
  const states = new Set<string>();
  while (wunsch.gift && sec++ < 900) run(w, 1), states.add(p.state);
  assert.equal(wunsch.daheim?.house, p.house, `nach ${sec} s in ${p.state}`);
  assert.deepEqual([wunsch.daheim!.kind, wunsch.daheim!.hue], [kind, hue]);
  for (const s of ['werk', 'band', 'waggon', 'halle', 'wagen', 'haustür']) assert.ok(states.has(s), `nie: ${s}`);
  assert.equal(rad.nein!(w), null, 'danach darf man wieder');
});

test('Mein Geschenk kommt auch über Nacht und bei Stromausfall an', { timeout: 120_000 }, () => {
  const w = new World(), { wunsch } = w.workshop;
  w.hour = 21.2;
  run(w, 2);
  const tag = w.day, runde = w.parcels.round;
  fassAn(w, RAD, at, griffe.get(RAD)!);
  let sec = 0;
  run(w, 8);
  assert.ok(wunsch.gift);
  w.power.blackout();
  w.parcels.newRound();
  while (wunsch.gift && sec++ < 1100) run(w, 1);
  assert.ok(wunsch.daheim, `nach ${sec} s nicht da`);
  assert.ok(w.day > tag && w.parcels.round >= runde);
});

test('Ohne Tipp rechnet das Wunschrad nichts', () => {
  const w = new World(), { wunsch } = w.workshop, vorher = JSON.stringify([wunsch.kind, wunsch.hue]);
  w.hour = 9;
  run(w, 120);
  assert.deepEqual([wunsch.gift, wunsch.daheim, wunsch.offen, JSON.stringify([wunsch.kind, wunsch.hue])], [null, null, false, vorher]);
});

test('Das eigene Geschenk lässt sich begleiten, und jede Meldung führt an einen Ort, den es gibt', { timeout: 120_000 }, () => {
  const w = new World(), port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: at, levers: Array(5).fill(at), view: { min: 3, max: 166 } });
  const id = 'fahrzeug:geschenk' as const;
  for (const q of jetzt) if (q.at !== id) assert.ok(port.spot(q.at) && !/: $/.test(q.text), `${q.id}: ${q.at} gibt es nicht, oder „${q.text}“ hat keinen Namen`);
  assert.equal(port.vehicle(id), null);
  assert.ok(!port.vehicles().includes(id));
  w.hour = 9;
  run(w, 1);
  assert.ok(port.ask({ kind: 'berühren', thing: RAD }).ok);
  run(w, 7);
  assert.ok(port.vehicles().includes(id) && port.vehicle(id)!.now);
  assert.equal(port.ask({ kind: 'berühren', thing: RAD }).ok, false, 'nur eines zugleich');
  let vor = port.spot(id)!, sprung = 0;
  while (w.workshop.wunsch.gift) {
    w.step(STEP);
    const s = port.spot(id)!;
    sprung = Math.max(sprung, Math.hypot(s.x - vor.x, s.y - vor.y, s.z - vor.z));
    vor = s;
  }
  assert.ok(sprung < 3, `Das Geschenk springt ${sprung.toFixed(1)} weit`);
  assert.equal(port.vehicle(id), null);
  assert.ok(port.spot(port.geschenkDaheim()!.place));
  // Wer nicht dabei war, wird einmal gerufen und findet danach immer noch hin.
  const mein = (sec: number) => {
    for (let i = 0; i < sec / STEP; i++) w.step(STEP), i % 10 || port.tick();
    return port.happenings().filter((q) => q.mein).map((q) => [q.mein, q.at]);
  }, { place } = port.geschenkDaheim()!;
  assert.deepEqual(mein(5), [['ruft', place]]);
  assert.ok(w.workshop.wunsch.draußen === 1 && w.workshop.wunsch.tür, 'das Kind steht draußen, die Tür ist offen');
  assert.deepEqual(mein(80), [['still', place]]);
  w.hour = 23;
  run(w, 5);
  assert.equal(w.workshop.wunsch.draußen, 0, 'nachts ist es drinnen');
});
