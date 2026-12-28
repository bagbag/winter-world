import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { zugImFenster } from '../src/sim/stories/zug.ts';
import type { World } from '../src/sim/world.ts';
import { Geo } from '../src/view/geo.ts';
import { drawHouse, type Sinks } from '../src/view/houses/index.ts';
import { townSite } from '../src/view/houses/site.ts';
import { TOWN } from '../src/view/houses/town.ts';
import { clockwork, Laden, trainAt } from '../src/view/houses/uhrenladen.ts';
import { houses } from '../src/world/layout.ts';
import { through, told, world } from './stories-welt.ts';

const ZUG = 'geschichte:zug';
/** Stellt her, was die Geschichte sieht: wo Herr Eilig ist und welche Päckchen da sind. */
const lage = (w: World, daheim: boolean, da: boolean): void => {
  const { eilig } = w.people;
  eilig.inside = daheim;
  w.parcels.restore(da ? [eilig.home!.id] : []);
  w.stories.step(0.05);
};

test('Der Zug fährt erst, wenn das Päckchen da und Herr Eilig daheim ist, und bleibt dann', () => {
  const w = world();
  assert.equal(houses[w.people.eilig.home!.id]!.key, 'h9');
  for (const [daheim, da] of [[false, false], [true, false], [false, true]] as const) {
    lage(w, daheim, da);
    assert.equal(zugImFenster(w), false);
  }
  lage(w, true, true);
  assert.ok(zugImFenster(w));
  lage(w, false, false);
  assert.ok(zugImFenster(w), 'bleibt in der nächsten Runde');
  assert.deepEqual(told(w, ZUG), ['fährt'], 'steht einmal im Heft');
  assert.ok(zugImFenster(through(w)), 'übersteht Speichern und Laden');
});

test('Er kommt links ins Fenster, fährt nach rechts und bleibt dabei im Haus', () => {
  const h = houses.find((q) => q.key === 'h9')!, o: Sinks = { form: new Geo(), trim: new Geo(), near: new Geo(), wins: [], smokes: [], leaves: [], boards: [], clockwork: clockwork() };
  drawHouse(h, townSite([]), o, TOWN[h.id]);
  const [t] = o.clockwork.tracks, { panes } = t!, [links, rechts] = panes as readonly [readonly [number, number], readonly [number, number]];
  assert.equal(o.clockwork.tracks.length, 1);
  assert.ok(o.clockwork.dials.length > 20);
  assert.equal(o.clockwork.cats.length, 1, 'die schwarze Katze sitzt vor der Tür');
  assert.ok(trainAt(0.05, panes)! < links[0], 'die erste Fahrt beginnt links hinter dem Rahmen');
  let vorher: number | null = null, pausen = 0, runden = 0;
  for (let s = 0; s < 40; s += 0.02) {
    const x = trainAt(s, panes);
    if (x === null) pausen += vorher === null ? 0 : 1;
    else {
      assert.ok(Math.abs(x) + 0.24 < h.w / 2, `ragt bei ${x} aus der Hauswand`);
      assert.ok(Math.abs(x) - 0.24 > 0.43, `steckt bei ${x} in der Türnische`);
      if (vorher !== null) assert.ok(x > vorher && x - vorher < 0.05, 'springt');
      if (vorher === null && x < links[1]) runden++;
      if (vorher === null) assert.ok(x < links[0] || (x < rechts[0] && x > links[1]), 'taucht mitten im Fenster auf');
    }
    vorher = x;
  }
  assert.ok(runden >= 4 && pausen >= 8);
});

test('Das Bild lässt ihn nach dem Aufbau und in jeder neuen Welt links beginnen', () => {
  const h = houses.find((q) => q.key === 'h9')!, o: Sinks = { form: new Geo(), trim: new Geo(), near: new Geo(), wins: [], smokes: [], leaves: [], boards: [], clockwork: clockwork() };
  drawHouse(h, townSite([]), o, TOWN[h.id]);
  const laden = new Laden(o.clockwork), t = o.clockwork.tracks[0]!, cam = new THREE.Vector3(h.x, 1, h.z + 8), orte: number[] = [];
  // Der Dampf verrät, wo der Zug fährt. Er beginnt erst im Fenster.
  const bild = (w: World, sek: number): void => {
    for (let s = 0; s < sek; s += 0.05) {
      w.time += 0.05;
      laden.update(w, 0.05, cam, (x) => orte.push(x - h.x));
    }
  };
  for (const zeit of [3, 5.5, 101]) {
    const w = world();
    w.time = zeit;
    bild(w, 1);
    assert.equal(orte.length, 0, 'ohne Päckchen kein Zug');
    lage(w, true, true);
    bild(w, 4);
    assert.ok(orte[0]! < t.panes[0]![0] + 0.6, `beginnt bei ${orte[0]}`);
    orte.length = 0;
    const film = through(w);
    film.time = zeit;
    bild(film, 3);
    assert.ok(orte[0]! < t.panes[0]![0] + 0.6, `beginnt nach dem Sprung bei ${orte[0]}`);
    orte.length = 0;
  }
});
