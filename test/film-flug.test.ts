// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionKey } from '../src/world/table/regions.ts';
import { play, reel, studio, um } from './film-welt.ts';

test('Film: mischt die Gegenden, fliegt durch freie Luft und springt nur im Dunkeln', () => {
  let flights = 0, flying = false, last = 0, shot = '';
  const seen = play(8, false, ({ film, cam, from, t, crowded }) => {
    const way = cam.position.distanceTo(from);
    if (film.flying) {
      if (!flying) flights++;
      assert.ok(!crowded(), `Flug von ${film.shot.id} streift etwas bei ${cam.position.toArray().map(Math.round)}`);
    }
    // Ohne Ruck: Das Tempo ändert sich von Bild zu Bild nur wenig, auch beim Abheben und Landen.
    // Ein gewollter Schnitt springt genau einmal.
    const cut = film.shot.schnitt && film.shot.id !== shot;
    shot = film.shot.id;
    if (film.veil < 0.95 && !cut) assert.ok(Math.abs(way - last) < 1.2, `Ruck bei ${film.shot.id} nach ${t.toFixed(1)} s: ${last.toFixed(2)} → ${way.toFixed(2)}`);
    last = film.veil < 0.95 && !cut ? way : 0;
    flying = film.flying;
  });
  assert.ok(flights >= 3, `nur ${flights} Flüge`);
  assert.ok(new Set(seen).size >= 4, `nur ${[...new Set(seen)].join(', ')}`);
});

test('„Film von hier“ beginnt mit dem Auftakt der Gegend und bleibt erst einmal dort', () => {
  const { w, film, step } = studio(3);
  um(w, 9);
  for (const k of Object.keys(reel) as RegionKey[]) {
    film.cut(w, { region: k });
    assert.ok(film.shot.auftakt && reel[k]!.includes(film.shot), k);
    step();
    assert.equal(film.flying, false);
  }
});
