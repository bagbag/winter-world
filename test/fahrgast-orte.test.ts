// Plätze, die mit einem Ort oder in der Luft reisen: Nichts springt ohne Schleier, jede Fahrt endet an einem guten Platz.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAY_SECONDS, World } from '../src/sim/world.ts';
import { heightAt } from '../src/world/layout.ts';
import type { Eye, Source } from '../src/view/cabin/types.ts';
import { zipfahrt } from '../src/regions/gipsgebirge/reissverschlussbahn/platz.ts';
import { gondelfahrt } from '../src/regions/stadt/seilbahn-piste/platz.ts';
import { angebot } from '../src/view/mittendrin/index.ts';
import type { Bühne } from '../src/view/mittendrin/quelle.ts';
import { fahrgäste } from '../src/view/cabin/fahrgast.ts';
import { imBallon } from '../src/view/mittendrin/ballon.ts';

const DT = 1 / 20;
/** Diese Plätze lesen nur Uhr und Seil, die ganze Welt muss dafür nicht laufen. */
const tick = (w: World): void => {
  w.hour += (DT * 24) / DAY_SECONDS;
  w.time += DT;
  w.cable += DT * 1.9;
};
const none = () => {}, bühne = (calm = false): Bühne => ({ calm: () => calm, hoch: () => false, puff: none, funken: none, rider: none, ballon: none, schein: none, leute: none, winkt: none, bitte: () => ({ ok: true, when: 'sofort' }), klang: none, stimme: none, wer: () => 'person:0', sieht: () => true, eile: none });
/** Fährt mit und prüft jeden Schritt: höchstens `v` je Sekunde und `turn` rad je Sekunde, außer im Dunkeln */
function fahrt(w: World, source: Source, seconds: number, v: number, turn: number, each: (e: Eye) => void): number {
  const e: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  let old: Eye | null = null, t = 0;
  for (; t < seconds; t += DT) {
    tick(w);
    if (!source(w, e)) break;
    if (old && !((old.veil ?? 0) > 0.8)) {
      assert.ok(Math.hypot(e.x - old.x, e.y - old.y, e.z - old.z) < v * DT, `Sprung um ${w.hour.toFixed(2)} Uhr`);
      assert.ok(Math.abs(Math.atan2(Math.sin(e.heading - old.heading), Math.cos(e.heading - old.heading))) < turn * DT, `Ruck um ${w.hour.toFixed(2)} Uhr`);
    }
    each(e);
    old = { ...e };
  }
  return t;
}
test('Reißverschlussbahn: hinauf, oben winkt Haken, und die Fahrt ist zu Ende', () => {
  const w = new World();
  w.hour = 10.8;
  const halts: string[] = [];
  let dunkel = 0;
  fahrt(w, zipfahrt(bühne()), 130, 5.5, 0.75, (e) => {
    if (e.veil! > 0.8) dunkel++;
    const name = e.stop!.here ? e.stop!.name : 'unterwegs';
    if (halts.at(-1) !== name) halts.push(name);
    assert.equal(!!e.after, e.stop!.here);
  });
  assert.deepEqual(halts, ['Talstation', 'unterwegs', 'Bergstation']);
  assert.ok(dunkel > 0);
});
test('Reißverschlussbahn bei ruhiger Bewegung: Der Blick bleibt auf der Strecke', () => {
  const w = new World(), a: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 }, b = { ...a };
  const ruhig = zipfahrt(bühne(true)), bewegt = zipfahrt(bühne());
  let groesste = 0;
  for (w.hour = 11; w.hour < 12.2; tick(w)) {
    ruhig(w, a);
    bewegt(w, b);
    const off = Math.abs(Math.atan2(Math.sin(a.heading - b.heading), Math.cos(a.heading - b.heading)));
    groesste = Math.max(groesste, off);
    if (a.stop!.here) continue;
    // In Fahrtrichtung, auch oben
    const x = a.x, z = a.z;
    tick(w);
    ruhig(w, a);
    if (Math.hypot(a.x - x, a.z - z) > 0.02) assert.ok(Math.sin(a.heading) * (a.x - x) + Math.cos(a.heading) * (a.z - z) > 0, `rückwärts um ${w.hour.toFixed(2)}`);
  }
  assert.ok(groesste > 1);
});
test('Gondel: vom Tal ohne Sprung bis auf den Gipfel, dort steigt man aus', () => {
  const w = new World();
  w.hour = 11;
  tick(w);
  let last: Eye | null = null;
  const t = fahrt(w, gondelfahrt(bühne()), 200, 3.2, 1.6, (e) => { last = { ...e }; });
  assert.ok(t > 15 && t < 120, `${t.toFixed(0)} s`);
  assert.ok(last!.after!.y > 36);
});
test('Ballon: der Flug ruhig, nie im Boden, und nach einer guten Minute landet man', () => {
  const w = new World();
  w.hour = 8.1;
  let top = 0;
  const t = fahrt(w, imBallon(bühne(true)), 300, 2.5, 0.12, (e) => {
    top = Math.max(top, e.y);
    assert.ok(e.y > heightAt(e.x, e.z) + 1);
  });
  assert.ok(top > 22 && t > 60 && t < 95, `${top} ${t}`);
  w.hour = 17;
  assert.ok(angebot(w, 'fahrzeug:ballon')!.later);
});
test('Zug und Postbus: Nach der Runde steigt man aus, es pfeift oder hupt einmal, und die Fahrt ist zu Ende', () => {
  const w = new World(), tour = () => w.traffic.cars.find((c) => c.kind === 'bus' && c.tour);
  w.hour = 10;
  while (!tour()) w.step(0.1);
  const bus = tour()!;
  for (const [id, sitz] of [[w.rail.trains[0]!.name, () => true], [`fahrzeug:auto-${bus.id}`, () => !!bus.tour]] as const) {
    const gerufen: string[] = [], mit = fahrgäste({ ...bühne(), bitte: (a) => (gerufen.push(a.kind), { ok: true, when: 'sofort' }) }), e: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
    let t = 0, abschied = 0;
    for (; t < 600; t += 0.1) {
      w.step(0.1);
      delete e.abschied;
      if (!mit(w, id, e, () => (sitz() ? Object.assign(e, { veil: 0 }) : null))) break;
      if (e.abschied) abschied += 0.1;
    }
    assert.ok(t > 20 && t < 600, `${id}: ${t.toFixed(0)} s`);
    assert.ok(abschied > 5);
    assert.deepEqual(gerufen, ['grüßen']);
  }
});
