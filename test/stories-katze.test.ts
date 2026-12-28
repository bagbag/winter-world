// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BESUCH } from '../src/regions/klemmenau/katzenwarte/haltungen.ts';
import { standVon } from '../src/regions/klemmenau/katzenwarte/zustand.ts';
import { besuchsart, katzen } from '../src/sim/stories/katze.ts';
import type { World } from '../src/sim/world.ts';
import { mit, port, run, through, told, world } from './stories-welt.ts';

const f = (w: World) => w.stories.get(katzen).facts;
/** Ein ganzer Besuch. Sagt, wie er verlief und ob und wann das Licht ausging. */
function besuch(w: World): { art: string; dunkel: number } {
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.power.failed.fill(false);
  assert.ok(w.events.trigger('katze'));
  const art = besuchsart(w);
  let dunkel = -1;
  run(w, 130, () => {
    if (dunkel < 0 && w.power.out) dunkel = w.events.t.katze!;
    return w.events.t.katze! < 0;
  });
  assert.equal(w.events.t.katze, -1);
  return { art, dunkel };
}
/** Der nächste Vormittag: Schnurr steht an der Winde. */
function vormittag(w: World, bis: () => boolean): boolean {
  w.day++;
  w.hour = 9.2;
  return run(w, 75, bis);
}

test('In einer neuen Welt tippt sie nach 19 s aufs Pult, am nächsten Vormittag steht der Fisch auf dem Rahmen', () => {
  const w = world();
  w.hour = 18;
  run(w, 5);
  const { art, dunkel } = besuch(w);
  assert.equal(art, 'abwehr');
  assert.ok(Math.abs(dunkel - 19) < 0.1, String(dunkel));
  assert.deepEqual(told(w, katzen.id), ['abdruck']);
  assert.equal(standVon(w).kran.los, 0);
  // Nach dem Uhrsprung steht Schnurr plötzlich woanders, das zählt nicht.
  let sprung = 0, vorher = -1, i = 0;
  assert.ok(vormittag(w, () => {
    const { fahrt } = standVon(w).kran;
    if (i++ > 60) sprung = Math.max(sprung, Math.abs(fahrt - vorher));
    vorher = fahrt;
    return w.stories.get(katzen).state === 'angebot';
  }));
  assert.ok(sprung < 0.02, `die Dose ruckt um ${sprung}`);
  const { fahrt, los, fische } = standVon(w).kran;
  assert.ok(fahrt > 0.999 && los > 0.999 && fische === 3);
  assert.deepEqual(told(w, katzen.id), ['abdruck', 'angebot']);
});

test('Sie frisst und lässt das Licht an, Schnurr füllt nach', () => {
  const w = mit(world(), 'angebot', { dose: 1 }, katzen);
  w.hour = 18;
  assert.deepEqual(besuch(w), { art: 'annäherung', dunkel: -1 });
  assert.equal(f(w).fische, 0);
  assert.equal(f(w).vertrauen, 1);
  assert.equal(told(w, katzen.id).at(-1), 'fisch');
  const z = through(w);
  assert.deepEqual(z.stories.save()[katzen.id], w.stories.save()[katzen.id]);
  assert.ok(vormittag(z, () => f(z).fische === 3 && f(z).dose === 1), JSON.stringify(f(z)));
});

test('Nach vier braven Besuchen will sie spielen, die Tafel warnt vorher, danach ist sie wieder brav', () => {
  const w = mit(world(), 'annäherung', { dose: 1, vertrauen: 3, brav: 3 }, katzen);
  w.hour = 18;
  assert.equal(besuch(w).dunkel, -1);
  run(w, 5);
  assert.equal(standVon(w).tafel.stufe, 3);
  const { art, dunkel } = besuch(w);
  assert.equal(art, 'verspielt');
  assert.ok(Math.abs(dunkel - BESUCH.verspielt.schreck) < 0.1);
  assert.equal(told(w, katzen.id).at(-1), 'verspielt');
  assert.equal(f(w).vertrauen, 4);
  assert.equal(besuch(w).art, 'annäherung');
  assert.equal(w.stories.get(katzen).state, 'vertraut');
});

test('Vertraut schläft sie am Rand ein, und das Heft erzählt es erst dann; auch später wird sie wieder verspielt', () => {
  const w = mit(world(), 'vertraut', { dose: 1, vertrauen: 5, brav: 3 }, katzen);
  w.hour = 18;
  w.events.trigger('katze');
  run(w, 50);
  assert.ok(!told(w, katzen.id).includes('schläft'));
  run(w, 75);
  assert.equal(told(w, katzen.id).at(-1), 'schläft');
  assert.equal(w.power.out, false);
  assert.equal(besuch(w).art, 'verspielt');
  assert.equal(besuchsart(w), 'freundschaft');
});

test('Wer ruhig zu ihr hinsieht, gewinnt schneller ihr Vertrauen; ihre Orte stehen im Heft', () => {
  const w = mit(world(), 'annäherung', { dose: 1, vertrauen: 1 }, katzen), p = port(w);
  w.hour = 18;
  w.viewer.look({ x: 330, y: 40, z: 60 }, { x: 370, z: 20 }, true);
  besuch(w);
  assert.equal(f(w).vertrauen, 3);
  for (const [k, b] of Object.entries(katzen.beats)) assert.ok(p.atlas.places.some((q) => q.id === b.at), `${k}: ${b.at}`);
});
